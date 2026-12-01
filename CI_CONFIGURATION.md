# CI Configuration Guide - Bold IDP (React)

## Overview

This document describes the Continuous Integration (CI) setup for the **@syncfusion/bold-idp** package, a React component library for Intelligent Document Processing, publishing to the **internal Syncfusion Nexus repository**.

## Package Information

- **Package Name**: `@syncfusion/bold-idp`
- **Nexus Repository**: https://nexus.syncfusioninternal.com/repository/ej2-development
- **Repository**: https://gitea.syncfusion.com/bold/bold-idp
- **Package Type**: ES Module + CommonJS + TypeScript Definitions
- **Publish Location**: https://nexus.syncfusioninternal.com/#browse/browse:bold-idp

## Registry Configuration

### .npmrc Setup

The `.npmrc` file configures npm to use the internal Syncfusion Nexus repository:

```
registry=https://nexus.syncfusioninternal.com/repository/ej2-development
@syncfusion:registry=https://nexus.syncfusioninternal.com/repository/ej2-development
access=public
```

**Key Points:**
- Registry points to internal Nexus server (not public npm)
- `@syncfusion` scoped packages use the same Nexus repository
- Both registries must match for proper dependency resolution
- Credentials are stored in Jenkins configuration

### Dependency Resolution

All Syncfusion dependencies use **wildcard versions** (`*`):

```json
"@syncfusion/ej2-base": "*",
"@syncfusion/ej2-buttons": "*",
"@syncfusion/ej2-dropdowns": "*",
...
```

**Why Wildcards?**
- Ensures latest available version from Nexus repository
- Prevents "No matching version found" errors
- Aligns with ej2-pdfviewer-library reference implementation
- Simplifies version management in CI/CD

### Nexus Authentication

Credentials are configured in Jenkins:
1. Set `NPM_USERNAME` environment variable
2. Set `NPM_PASSWORD` environment variable
3. Jenkins passes these to npm during `npm install` and `npm publish`

## CI Pipeline Stages

The Jenkins pipeline (`Jenkinsfile`) executes the following stages:

### 1. **Import**
   - Loads shared Groovy scripts from `ej2-groovy-scripts` repository
   - Provides common CI/CD utilities (validation, status updates)

### 2. **Checkout**
   - Clones the repository and checks out the relevant branch
   - Validates git credentials

### 3. **Validation**
   - Retrieves project details via shared scripts
   - Sets GitLab commit status to 'running'
   - Validates commit message format

### 4. **Install**
   - Command: `npm install`
   - Resolves dependencies from Nexus repository
   - Creates `node_modules/` and `package-lock.json`
   - **Error Handling**: Fails if dependencies cannot be resolved

### 5. **Compile**
   - Command: `npm run build`
   - TypeScript compilation: `tsc -b`
   - Vite bundling with optimizations
   - Output:
     - `dist/bold-idp.umd.min.js` (UMD bundle)
     - `dist/bold-idp.es.js` (ES Module)
     - `dist/index.d.ts` (TypeScript definitions)

### 6. **Test**
   - Command: `npm run test:run`
   - Vitest unit tests
   - **Note**: Type-check and lint can be added as needed

### 7. **Publish**
   - Command: `npm publish`
   - Publishes to Nexus repository at:
     ```
     https://nexus.syncfusioninternal.com/#browse/browse:bold-idp
     ```
   - Package file: `@syncfusion/bold-idp/bold-idp-{version}.tgz`
   - Access level: public
   - **Status**: Upload to internal Nexus (not public npm)

### 8. **Post Publish**
   - Prints confirmation message
   - Can trigger notifications or cleanup

### 9. **Trigger** (Protected Branches Only)
   - Triggers dependent builds on protected branches (main, develop)
   - Uses GitHub webhook integration

## Build Artifacts

### Output Structure

```
dist/
├── bold-idp.umd.min.js       # Universal Module Definition (minified)
├── bold-idp.es.js             # ES Module (tree-shakeable)
├── index.d.ts                 # TypeScript definitions
└── [source maps if enabled]
```

### npm Package Contents

Included in published package:
- ✅ Compiled JavaScript (dist/)
- ✅ TypeScript definitions (dist/index.d.ts)
- ✅ package.json metadata
- ✅ README.md
- ✅ LICENSE

Excluded from package (.npmignore):
- ❌ Source code (src/)
- ❌ Build configuration
- ❌ Test files
- ❌ Development tools
- ❌ Internal directories (.agent, .codestudio)

## Publishing to Nexus

### URL and Path

**Repository URL:**
```
https://nexus.syncfusioninternal.com/#browse/browse:bold-idp
```

**Published Package Path:**
```
@syncfusion/bold-idp/bold-idp-{version}.tgz
```

Example:
```
https://nexus.syncfusioninternal.com/repository/ej2-development/@syncfusion/bold-idp/bold-idp-10.0.1.tgz
```

### Version Format

Package versions follow semantic versioning:
- **Major.Minor.Patch** (e.g., 10.0.1)
- Updated in `package.json` before each release
- Jenkins CI uses version from package.json

## npm Scripts

### Development
```bash
npm run dev              # Start Vite dev server
npm run build           # Production build
npm run preview         # Preview production build
```

### Testing & Quality
```bash
npm run test:run        # Run Vitest tests
npm run lint            # ESLint code quality
npm run type-check      # TypeScript type checking
npm run local-test      # Type-check + lint + tests
```

### CI Pipeline
```bash
npm install             # Install dependencies
npm run build           # Compile with Vite
npm run test:run        # Run tests
npm publish             # Publish to Nexus
```

## Troubleshooting

### Issue: "No matching version found for @syncfusion/ej2-buttons"

**Causes:**
1. npm registry pointing to wrong URL
2. Dependencies not published to Nexus
3. Network connectivity issue

**Solutions:**
1. Verify `.npmrc` registry URL:
   ```bash
   npm config get registry
   # Should output: https://nexus.syncfusioninternal.com/repository/ej2-development
   ```

2. Check Nexus repository accessibility:
   ```bash
   curl https://nexus.syncfusioninternal.com/repository/ej2-development/@syncfusion/ej2-buttons
   ```

3. Clear npm cache:
   ```bash
   npm cache clean --force
   rm -rf node_modules package-lock.json
   npm install
   ```

### Issue: npm publish fails with authentication error

**Solutions:**
1. Verify Jenkins credentials:
   - Check Jenkins dashboard for NPM_USERNAME/NPM_PASSWORD
   - Ensure credentials are current and valid

2. Test authentication locally:
   ```bash
   npm login --registry https://nexus.syncfusioninternal.com/repository/ej2-development
   npm publish --registry https://nexus.syncfusioninternal.com/repository/ej2-development
   ```

3. Check Nexus repository permissions

### Issue: Build fails with TypeScript errors

**Solutions:**
1. Run locally:
   ```bash
   npm run type-check
   npm run build
   ```

2. Check Node version:
   ```bash
   node --version  # Should be >= 18.0.0
   ```

3. Verify dependencies:
   ```bash
   npm ls
   ```

### Issue: Tests fail in CI

**Solutions:**
1. Run tests locally:
   ```bash
   npm run test:run
   ```

2. Check test output for specific failures

3. Verify Vitest configuration in `vite.config.ts`

## Development Workflow

### Local Setup

```bash
# Clone and setup
git clone https://gitea.syncfusion.com/bold/bold-idp.git
cd bold-idp

# Configure npm registry
npm config set registry https://nexus.syncfusioninternal.com/repository/ej2-development

# Install dependencies
npm install

# Start development server
npm run dev
```

### Making Changes

```bash
# Create feature branch
git checkout -b feature/my-feature

# Make changes to src/

# Test locally
npm run test:run
npm run lint
npm run type-check

# Commit changes
git add .
git commit -m "Feature: description"

# Push to development
git push origin feature/my-feature

# Create pull request on Gitea
```

### Version Updates

Before publishing a new version:

1. Update version in `package.json`:
   ```json
   {
     "version": "10.0.2"
   }
   ```

2. Update CHANGELOG if maintaining one

3. Commit and push:
   ```bash
   git commit -am "Version 10.0.2"
   git push origin develop
   ```

4. Jenkins CI will automatically publish to Nexus

## Monitoring & Maintenance

### Published Packages

View published packages in Nexus:
```
https://nexus.syncfusioninternal.com/#browse/browse:bold-idp
```

Check specific version:
```
https://nexus.syncfusioninternal.com/repository/ej2-development/@syncfusion/bold-idp/
```

### CI Build History

Monitor builds in Jenkins:
- Pipeline status
- Build duration
- Failed stages
- Test results

### Dependencies

Check for dependency updates:
```bash
npm outdated
npm audit
```

Update dependencies:
```bash
npm update
npm audit fix
```

## Environment Variables

### Jenkins Configuration

Required environment variables in Jenkins:
- `NPM_USERNAME` - Nexus repository username
- `NPM_PASSWORD` - Nexus repository password
- `GiteaCredentialID` - Git credentials for repository access

### Build Environment

CI pipeline runs on:
- **Agent**: EJ2Node24
- **OS**: Linux
- **Node Version**: 24+
- **npm Version**: Latest on agent

## Security Considerations

1. **Credentials**: npm tokens stored in Jenkins credentials store
2. **Registry**: Uses internal Nexus (not public npm)
3. **Access Control**: Only authorized users can publish
4. **Source Protection**: Source code excluded from npm package via .npmignore
5. **License**: Maintained in published package

## Reference Implementation

This configuration is based on:
- **ej2-pdfviewer-library**: npm publishing to Nexus
- **ej2-groovy-scripts**: Shared CI/CD utilities

For questions or issues, refer to these repositories.

## Support & Help

### Documentation
- See project README.md for usage
- Check GitHub issues for known problems
- Review CI_SETUP_MASTER_GUIDE.md for system overview

### Troubleshooting Steps
1. Check this document's Troubleshooting section
2. Review Jenkins build logs
3. Test locally: `npm install && npm run build && npm run test:run`
4. Contact DevOps team for infrastructure issues

---

**Version**: 2.0
**Last Updated**: 2024
**Status**: Active - Nexus Publishing Enabled
**Published To**: https://nexus.syncfusioninternal.com/#browse/browse:bold-idp
