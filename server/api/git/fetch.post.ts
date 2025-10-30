export default defineEventHandler(async (event) => {
  try {
    const { stdout, stderr } = await execGitCommand('git fetch --all --prune');
    
    return {
      success: true,
      message: stdout || stderr || 'Fetch completed successfully'
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
});
