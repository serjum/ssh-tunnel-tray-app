# Publishing

## Before Pushing

1. Install dependencies:
   ```bash
   npm install
   ```
2. Verify the project:
   ```bash
   npm test
   ./node_modules/.bin/tsc --noEmit
   npm run build
   ```
   These same checks also run in GitHub Actions CI on pushes and pull requests.
3. Confirm the repo is clean:
   - `node_modules/` is ignored
   - `dist/` is ignored
   - no local credentials or private hostnames are committed

## Suggested Initial Push

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

## License Choice

This repository is prepared under the MIT License.

MIT is one of the most permissive mainstream open-source licenses and is a very common default. It is not literally the "most open" in every sense:

- `0BSD` and `Unlicense` are even more minimal
- `Apache-2.0` is also permissive, but adds an explicit patent grant

For a simple app you want others to use, fork, and modify freely, MIT is a strong and very standard choice.
