export default defineEventHandler(async (event) => {
  try {
    const { stdout, stderr } = await execGitCommand('git pull');
    
    return {
      success: true,
      message: stdout || stderr || 'Pull completed successfully'
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
});
