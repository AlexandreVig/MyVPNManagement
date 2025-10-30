import { spawn } from 'child_process';

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event);
    const { script } = body;
    
    if (!script) {
      return {
        success: false,
        error: 'Script path is required'
      };
    }
    
    const repoPath = process.env.GIT_REPO_PATH || process.cwd();
    
    console.log(`[Python Runner] Starting script: ${script}`);
    console.log(`[Python Runner] Working directory: ${repoPath}`);
    
    // Set up SSE headers for streaming
    setResponseHeaders(event, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
    
    const stream = createEventStream(event);
    
    // Use -u flag to disable Python output buffering
    const pythonProcess = spawn('python3', ['-u', script], {
      cwd: repoPath,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    
    // Send the PID to the client so they can stop it
    stream.push(JSON.stringify({ type: 'pid', data: pythonProcess.pid?.toString() || '' }));
    
    pythonProcess.stdout.on('data', (data) => {
      const output = data.toString();
      console.log(`[Python Runner] STDOUT: ${output.trim()}`);
      const payload = JSON.stringify({ type: 'stdout', data: output });
      stream.push(payload);
    });
    
    pythonProcess.stderr.on('data', (data) => {
      const output = data.toString();
      console.log(`[Python Runner] STDERR: ${output.trim()}`);
      const payload = JSON.stringify({ type: 'stderr', data: output });
      stream.push(payload);
    });
    
    pythonProcess.on('error', (error) => {
      console.error(`[Python Runner] ERROR:`, error);
      const payload = JSON.stringify({ type: 'error', data: error.message });
      stream.push(payload);
      stream.close();
    });
    
    pythonProcess.on('close', (code) => {
      console.log(`[Python Runner] Process exited with code: ${code}`);
      const payload = JSON.stringify({ 
        type: 'exit', 
        data: `Process exited with code ${code}` 
      });
      stream.push(payload);
      stream.close();
    });
    
    return stream.send();
    
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
});
