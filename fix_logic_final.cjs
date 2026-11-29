const fs = require('fs');
let content = fs.readFileSync('src/hooks/useGameEngine.js', 'utf8');

// Fix 2: Remove incorrect wall count increment in God-Merge
// Using a more robust regex or simple string split
const targetPart = "setTotalWallsDestroyed(prev => prev + 1);";
const contextStart = "mergeMult = 3;";
const contextEnd = "earnFragments(1);";

if (content.includes(targetPart)) {
    // Check if it's inside the God-Merge section (near mergeMult = 3)
    // We only want to remove it if it's NOT in the rock destruction section.
    // In rock destruction, it's near "CRASH!".
    
    // Let's just find the one that is NOT near "CRASH!"
    const lines = content.split(/\r?\n/);
    let newLines = [];
    let removed = false;
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes(targetPart)) {
            // Check previous few lines for God-Merge context
            let isGodMergeContext = false;
            for (let j = Math.max(0, i-5); j < i; j++) {
                if (lines[j].includes("mergeMult = 3") || lines[j].includes("GOD-MERGE")) {
                    isGodMergeContext = true;
                    break;
                }
            }
            if (isGodMergeContext) {
                console.log(`Removing incorrect increment at line ${i+1}`);
                removed = true;
                continue; // skip this line
            }
        }
        newLines.push(lines[i]);
    }
    if (removed) {
        fs.writeFileSync('src/hooks/useGameEngine.js', newLines.join(content.includes('\r\n') ? '\r\n' : '\n'), 'utf8');
    } else {
        console.log('Target increment in God-Merge context not found');
    }
} else {
    console.log('targetPart not found');
}
鼓鼓鼓
