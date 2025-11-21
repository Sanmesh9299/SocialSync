#!/bin/bash
# Script to push SocialSync to GitHub

set -e

echo "🚀 SocialSync Git Push Helper"
echo "=============================="
echo ""

# Check if remote exists
if git remote | grep -q origin; then
    echo "✅ Remote 'origin' already exists:"
    git remote -v
    echo ""
    read -p "Do you want to push to existing remote? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "Pushing to GitHub..."
        git push -u origin main
        echo "✅ Successfully pushed to GitHub!"
    else
        echo "Skipping push."
    fi
else
    echo "📝 No remote repository configured yet."
    echo ""
    echo "To push to GitHub, run these commands:"
    echo ""
    echo "1. Create a repository on GitHub (https://github.com/new)"
    echo "2. Add the remote:"
    echo "   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git"
    echo "3. Push:"
    echo "   git push -u origin main"
    echo ""
    read -p "Enter your GitHub repository URL (or press Enter to skip): " repo_url
    if [ ! -z "$repo_url" ]; then
        git remote add origin "$repo_url"
        echo "✅ Added remote: $repo_url"
        echo "Pushing to GitHub..."
        git push -u origin main
        echo "✅ Successfully pushed to GitHub!"
    else
        echo "Skipped. You can add the remote manually later."
    fi
fi

echo ""
echo "📊 Summary:"
echo "  - Files committed: $(git ls-files | wc -l | xargs)"
echo "  - Commits: $(git log --oneline | wc -l | xargs)"
echo "  - Branch: $(git branch --show-current)"

