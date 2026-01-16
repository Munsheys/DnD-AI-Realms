import { AIServiceId, AIDataKey, AI_SERVICE_REGISTRY, AIServiceSpec } from "./aiServiceRegistry";

export type ServiceStatus = "WAITING" | "RUNNING" | "COMPLETED" | "SKIPPED" | "ERROR";

export interface ServiceExecutionState {
  id: AIServiceId;
  status: ServiceStatus;
  startTime?: number;
  endTime?: number;
  duration?: number;
  output?: any;
  error?: string;
  blockedBy: AIDataKey[];
}

export type ServiceRunner = (input: any) => Promise<any>;

interface SchedulerContext {
  campaignId: string;
  availableData: Map<AIDataKey, any>;
  services: Map<AIServiceId, ServiceExecutionState>;
  runners: Map<AIServiceId, ServiceRunner>;
}

export class AIScheduler {
  private context: SchedulerContext;
  private runningPromises: Map<AIServiceId, Promise<void>> = new Map();
  private onUpdate: ((states: Record<AIServiceId, ServiceExecutionState>) => void) | null = null;

  constructor(campaignId: string, initialData: Record<string, any> = {}) {
    this.context = {
      campaignId,
      availableData: new Map(Object.entries(initialData) as [AIDataKey, any][]),
      services: new Map(),
      runners: new Map()
    };

    // Initialize all known services
    Object.values(AI_SERVICE_REGISTRY).forEach(spec => {
      this.context.services.set(spec.id, {
        id: spec.id,
        status: "WAITING",
        blockedBy: [...spec.requires] // Initial block list
      });
    });
  }

  registerRunner(id: AIServiceId, runner: ServiceRunner) {
    this.context.runners.set(id, runner);
  }

  setUpdateCallback(cb: (states: Record<AIServiceId, ServiceExecutionState>) => void) {
    this.onUpdate = cb;
  }

  private notify() {
    if (this.onUpdate) {
      const snapshot: Record<string, ServiceExecutionState> = {};
      this.context.services.forEach(( val, key ) => {
        snapshot[key] = { ...val };
      });
      this.onUpdate(snapshot);
    }
  }

  /**
   * Main loop: Checks for runnable services, starts them, and waits for completion.
   */
  async run(): Promise<Record<AIServiceId, ServiceExecutionState>> {
    let pendingCount = this.context.services.size;
    
    // While we have services that are not COMPLETED, SKIPPED or ERROR
    while (true) {
      let active = false;
      const unfinished = Array.from(this.context.services.values()).filter(s => 
        ["WAITING", "RUNNING"].includes(s.status)
      );

      if (unfinished.length === 0) break;

      for (const serviceState of unfinished) {
        if (serviceState.status === "WAITING") {
          // Check dependencies
          const missingDeps = serviceState.blockedBy.filter(key => !this.context.availableData.has(key));
          
          if (missingDeps.length === 0) {
            // All dependencies met! Run it.
            this.startService(serviceState.id);
            active = true;
          } else {
            // Still blocked, update block list for UI visibility
            serviceState.blockedBy = missingDeps;
          }
        } else if (serviceState.status === "RUNNING") {
          active = true; // Still working
        }
      }
      
      this.notify();

      if (!active) {
         // Deadlock or finished
         break;
      }

      // Wait for at least one running service to finish/fail
      if (this.runningPromises.size > 0) {
        await Promise.race(this.runningPromises.values());
      } else {
        // No running promises but unfinished Waiting tasks that can't run -> Deadlock?
        // Check if we can skip remaining or if we're done
        break;
      }
    }
    
    this.notify();
    
    const finalState: Record<string, ServiceExecutionState> = {};
    this.context.services.forEach((v, k) => finalState[k] = v);
    return finalState as Record<AIServiceId, ServiceExecutionState>;
  }

  private startService(id: AIServiceId) {
    const state = this.context.services.get(id)!;
    const runner = this.context.runners.get(id);
    const spec = AI_SERVICE_REGISTRY[id];

    if (!runner) {
      console.warn(`No runner registered for ${id}, skipping.`);
      state.status = "SKIPPED";
      return;
    }

    state.status = "RUNNING";
    state.startTime = Date.now();
    state.blockedBy = [];
    
    // Construct input from required data
    const input: any = {};
    spec.requires.forEach(key => {
      input[key] = this.context.availableData.get(key);
    });

    const promise = runner(input)
      .then(output => {
        state.status = "COMPLETED";
        state.output = output;
        state.endTime = Date.now();
        state.duration = state.endTime - state.startTime!;
        
        // Publish outputs
        if (output && typeof output === 'object') {
             // Heuristic: mapping outputs to keys is tricky without strict typing on runner
             // For now, assume runner returns an object with keys matching 'provides'
             spec.provides.forEach(key => {
                 if (output[key] !== undefined) {
                     this.context.availableData.set(key, output[key]);
                 } else if (output.data && output.data[key]) {
                      // Support nested data return
                      this.context.availableData.set(key, output.data[key]);
                 }
             });
             
             // Fallback: If provides has 1 key, assume output IS that key
             if (spec.provides.length === 1 && !this.context.availableData.has(spec.provides[0])) {
                  this.context.availableData.set(spec.provides[0], output);
             }
        }
      })
      .catch(err => {
        state.status = "ERROR";
        state.error = err.message || String(err);
        state.endTime = Date.now();
        state.duration = state.endTime - state.startTime!;
      })
      .finally(() => {
        this.runningPromises.delete(id);
      });

    this.runningPromises.set(id, promise);
  }
}
