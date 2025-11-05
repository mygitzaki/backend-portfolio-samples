# GitHub Setup Instructions

## Step 1: Create GitHub Repository

1. Go to https://github.com/new
2. Repository name: `backend-portfolio-samples` (or any name you prefer)
3. Description: "Backend development portfolio - Node.js, Express, PostgreSQL"
4. Make it **Public** (so clients can see it)
5. **DO NOT** initialize with README, .gitignore, or license (we already have these)
6. Click "Create repository"

## Step 2: Push to GitHub

Run these commands in the `portfolio-backend-samples` directory:

```bash
cd portfolio-backend-samples

# Add all files
git add .

# Commit
git commit -m "Initial commit: Backend portfolio samples"

# Add remote (replace YOUR_USERNAME with your GitHub username)
git remote add origin https://github.com/YOUR_USERNAME/backend-portfolio-samples.git

# Push to GitHub
git branch -M main
git push -u origin main
```

## Step 3: Share Your Profile Link

After pushing, your portfolio will be at:
```
https://github.com/YOUR_USERNAME/backend-portfolio-samples
```

And your GitHub profile:
```
https://github.com/YOUR_USERNAME
```

## Notes

- This is a **separate repository** from your main project
- It contains only **sanitized code samples** (no sensitive data)
- It's **public** so clients can view it
- Your main `golikely-platform` repo can remain private

