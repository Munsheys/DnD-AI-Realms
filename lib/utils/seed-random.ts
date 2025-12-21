export class Random {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  // Linear Congruential Generator
  next(): number {
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, max: number): number {
    return Math.floor(this.range(min, max));
  }

  pick<T>(array: T[]): T {
    return array[this.int(0, array.length)];
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  float(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  weightedPick<T>(array: T[], weightFn: (item: T) => number): T {
    const weights = array.map(weightFn);
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    let r = this.next() * totalWeight;
    
    for (let i = 0; i < array.length; i++) {
      if (r < weights[i]) return array[i];
      r -= weights[i];
    }
    
    return array[0];
  }
}
