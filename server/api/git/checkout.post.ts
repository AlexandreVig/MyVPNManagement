export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event);
    const { branch } = body;
    
    if (!branch) {
      return {
        success: false,
        error: 'Branch name is required'
      };
    }
    
    // Use git switch instead of git checkout
    const { stdout, stderr } = await execGitCommand(`git switch ${branch}`);
    
    return {
      success: true,
      message: stdout || stderr,
      branch
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message
    };
  }
});
