# Claude Code Storage Configuration

## Current Setup

All Claude Code sessions and project metadata have been moved from **Drive C** (small capacity) to **Drive D** (larger capacity) to free up space and improve performance.

### Directory Structure

```
Drive D (Primary Storage)
└── Users/Admin/.claude/
    ├── projects/              # Project metadata and session tracking
    ├── sessions/              # Session transcripts
    ├── backups/               # Backup files
    ├── ide/                   # IDE integration data
    ├── shell-snapshots/       # Shell environment snapshots
    └── scheduled_tasks.json   # Scheduled task definitions

Drive C (Symlink - Transparent)
└── Users/Admin/.claude/       → Junction to D:\Users\Admin\.claude\
```

### How It Works

A **Windows junction** (directory symbolic link) redirects `C:\Users\Admin\.claude` to `D:\Users\Admin\.claude`. This means:

- Claude Code continues to work exactly as before (it looks at `C:\Users\Admin\.claude`)
- All data is actually stored on Drive D
- No code changes or configuration updates needed
- Future sessions automatically use Drive D

### Worktree Locations

Worktrees are created in the project directory:
- **Current project**: `D:\Work\Personal\WebDev\dnd-web-game\.claude\worktrees\`
  - `condescending-cray-eadc57/` (current session - Phase 1 implementation)
  - `tender-burnell-c07c3e/` (another worktree)

The project code itself remains in `D:\Work\Personal\WebDev\dnd-web-game\` (already on Drive D).

## Verification

To verify the setup is working:

```bash
# Should show contents from D:\Users\Admin\.claude
ls C:\Users\Admin\.claude

# Should show the same contents
ls D:\Users\Admin\.claude

# Should show the junction target
cmd /c "dir C:\Users\Admin\.claude | find Junction"
```

## If You Need to Undo

If you need to revert to Drive C storage (not recommended), follow these steps:

```powershell
# Delete the junction on C:
Remove-Item "C:\Users\Admin\.claude" -Force

# Copy data back to C:
Copy-Item -Path "D:\Users\Admin\.claude" -Destination "C:\Users\Admin\.claude" -Recurse
```

## Benefits

✅ **More storage space** - Drive D has more free space than Drive C  
✅ **Better performance** - Reduces contention on the system drive  
✅ **Transparent** - No changes to Claude Code behavior or configuration  
✅ **Future-proof** - All new sessions automatically use Drive D  
✅ **Reversible** - Can be changed back if needed  

## Storage Usage

After moving, Drive C should have significantly more free space. You can now install dependencies and run tests without disk-full errors.

---

**Junction Details** (for reference):
- Created: 2026-05-12
- Source: `D:\Users\Admin\.claude`
- Target: `C:\Users\Admin\.claude`
- Type: Windows Directory Junction
