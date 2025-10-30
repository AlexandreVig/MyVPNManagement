export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event);
    const { pid } = body;
    
    if (!pid) {
      return {
        success: false,
        error: 'Process ID is required'
      };
    }
    
    console.log(`[Python Runner] Stopping process: ${pid}`);
    
    try {
      process.kill(pid, 'SIGTERM');
      
      return {
        success: true,
        message: `Process ${pid} stopped`
      };
    } catch (error: any) {
      if (error.code === 'ESRCH') {
        return {
          success: false,
          error: 'Process not found'
        };
      }
      throw error;
    }
    
  } catch (error: any) {
    console.error('[Python Runner] Error stopping process:', error);
    return {
      success: false,
      error: error.message
    };
  }
});
