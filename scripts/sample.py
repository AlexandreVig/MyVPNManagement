#!/usr/bin/env python3
"""
Sample Python script for testing the console
"""
import time
import sys

def main():
    print("Starting deployment process...")
    time.sleep(1)
    
    print("Step 1: Checking environment...")
    time.sleep(1)
    print("✓ Environment check passed")
    
    print("\nStep 2: Building application...")
    time.sleep(2)
    print("✓ Build completed successfully")
    
    print("\nStep 3: Running tests...")
    time.sleep(1)
    print("✓ All tests passed")
    
    print("\nStep 4: Deploying to server...")
    time.sleep(2)
    print("✓ Deployment successful")
    
    print("\n" + "="*50)
    print("Deployment completed successfully!")
    print("="*50)

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)
