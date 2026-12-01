---
{
  "name": "Tidy code",
  "run-name": "Tidy code ${{ inputs.trial_id }}",
  "on": {
    "workflow_dispatch": {
      "inputs": {
        "trial_id": {
          "description": "Trial identity",
          "type": "string",
          "required": true
        }
      }
    },
    "push": {
      "branches": [
        "integrated-tidy-full-20261201-v1"
      ]
    },
    "status-comment": false,
    "reaction": "none",
    "roles": "all"
  },
  "if": "github.event_name == 'workflow_dispatch' && github.repository == 'mohanad-hafez/gh-aw-controller'",
  "runs-on": "ubuntu-24.04",
  "timeout-minutes": 10,
  "permissions": {
    "contents": "read",
    "issues": "read",
    "pull-requests": "read",
    "actions": "read",
    "copilot-requests": "write"
  },
  "concurrency": {
    "group": "integrated-tidy-source-task",
    "cancel-in-progress": false,
    "job-discriminator": "${{ github.run_id }}"
  },
  "engine": {
    "id": "copilot",
    "model": "gpt-4.1",
    "harness": {
      "use": "tidy_phase_controller.cjs",
      "max-retries": 0
    },
    "env": {
      "TIDY_SOURCE_ROOT": "${{ github.workspace }}/tidy-source",
      "TIDY_MAKEFILE_SHA256": "0f2bab09b492744925dc3367517b0a9ee0f8f1421d59868009cbf11176de56ad",
      "GH_AW_AWF_CONFIG_PATH": "${{ runner.temp }}/gh-aw/awf-config.json"
    }
  },
  "sandbox": {
    "agent": {
      "model-fallback": false,
      "token-steering": false
    }
  },
  "max-turns": 160,
  "network": {
    "allowed": [
      "defaults",
      "go",
      "*.sentry.io",
      "*.grafana.net"
    ]
  },
  "tools": {
    "cli-proxy": true,
    "github": {
      "min-integrity": "none",
      "allowed-repos": [
        "mohanad-hafez/gh-aw-controller"
      ],
      "toolsets": [
        "default"
      ]
    },
    "edit": true,
    "bash": [
      "make:*",
      "git restore:*",
      "git status"
    ]
  },
  "safe-outputs": {
    "create-issue": false,
    "create-pull-request": {
      "max": 1,
      "expires": "2d",
      "title-prefix": "[tidy] ",
      "labels": [
        "automation",
        "maintenance"
      ],
      "reviewers": [
        "copilot"
      ],
      "draft": false,
      "base-branch": "integrated-tidy-full-20261201-v1",
      "target-repo": "mohanad-hafez/gh-aw-controller",
      "allowed-repos": [
        "mohanad-hafez/gh-aw-controller"
      ],
      "auto-merge": false,
      "fallback-as-issue": false
    },
    "push-to-pull-request-branch": {
      "max": 1,
      "allowed-repos": [
        "mohanad-hafez/gh-aw-controller"
      ],
      "target-repo": "mohanad-hafez/gh-aw-controller"
    },
    "noop": {
      "report-as-issue": false
    },
    "report-missing-tool": {
      "create-issue": false
    },
    "report-incomplete": {
      "create-issue": false
    },
    "report-failure-as-issue": false,
    "threat-detection": {
      "engine": {
        "id": "copilot",
        "model": "gpt-4.1"
      },
      "report-as-issue": false
    },
    "jobs": {
      "record-tidy-ready": {
        "description": "Record completion of source Tidy steps0 through4. Store data only; the workflow runs step5.",
        "permissions": {
          "contents": "read"
        },
        "runs-on": "ubuntu-24.04",
        "inputs": {
          "stage_result": {
            "description": "ready_for_recompile",
            "type": "string",
            "required": true,
            "max-length": 32
          },
          "reason": {
            "description": "Actual source preparation result",
            "type": "string",
            "required": true,
            "max-length": 6000
          }
        },
        "output": "Source preparation result recorded.",
        "steps": [
          {
            "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
            "with": {
              "script": "const fs=require('fs');const output=JSON.parse(fs.readFileSync(process.env.GH_AW_AGENT_OUTPUT,'utf8'));const ready=output.items.filter(x=>x.type==='record_tidy_ready');if(ready.length!==1||ready[0].stage_result!=='ready_for_recompile'||!String(ready[0].reason||'').trim())throw Error('Invalid source phase datum');"
            }
          }
        ],
        "if": "(!cancelled()) && needs.agent.result == 'success' && needs.detection.result == 'success' && needs.detection.outputs.detection_success == 'true' && contains(needs.agent.outputs.output_types, 'record_tidy_ready')"
      }
    }
  },
  "steps": [
    {
      "name": "Setup source Node runtime",
      "uses": "actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1",
      "with": {
        "node-version": "24",
        "package-manager-cache": false
      }
    },
    {
      "name": "Setup source Go runtime",
      "uses": "actions/setup-go@924ae3a1cded613372ab5595356fb5720e22ba16",
      "with": {
        "go-version": "1.26.3",
        "cache": false
      }
    },
    {
      "name": "Verify complete source and stage pinned controller",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "env": {
        "TRIAL_ID": "${{ inputs.trial_id }}"
      },
      "with": {
        "script": "const fs=require('fs'),path=require('path'),crypto=require('crypto');\nconst dir=path.join(process.env.RUNNER_TEMP,'gh-aw/actions'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');\nif(hash(fs.readFileSync(path.join(dir,'copilot_harness.cjs')))!=='d2fb9894d0ec0b7ab70880a455491b3a2bfa64fb81f01ed02de0fba3112bb2b6')throw Error('Native runtime differs');\nfor(const [name,expected]of Object.entries({\"integrated_auto_harness.cjs\":\"02f7b5694a43afaa337ebb85f71f8e254e58dd1ac185f72a71ad9289a22eff36\",\"LICENSE.gh-aw\":\"2510b446bc1f0cf9702453075d20cd88631e20e5642658edb7325d9c1eb534f7\",\"lock_native_phase_harness.cjs\":\"cb69721038e819202f7cd67d4002fcbe741063c6867a1cc74bae6cfafbf18e13\",\"lock_phase_controller.cjs\":\"3b398deb145df67f910be5c34a1f95a46f4c4d567be8300dab31fdeed6a855e7\",\"lock_phase_evidence.cjs\":\"123160830d886ea9ead231b9ec2bf35d1083a10c5f68f51e3cd3b7f41172b6d0\",\"lock_phase_output_scope.cjs\":\"6721e698b15bb4ffef18f2d3a0efbcc32dfa99f602efd9fcd6cdb0f6d737a60f\",\"tidy_environment_guard.cjs\":\"72f2a1319b2ca5f4ca678004180acce16d0ec971b6d865ba9d7f7e6d73a41ce2\",\"tidy_make_context.cjs\":\"1020c41f041a8ea1bd9fbe1ed44c475bc88732528aa884ba0a85f7817d1bf020\",\"tidy_original_harness.cjs\":\"dbc1e7567f8f19a45c00a08be49a9c592873ec0a3597aa293ea0bdcf3133b684\",\"tidy_phase_controller.cjs\":\"4d9467ef061ffe5af9634dc02b2257cc7a6d20fa09db4130ff060aa9c548c58d\"})){\n const b=fs.readFileSync('.github/integration-runtime/'+name);if(hash(b)!==expected)throw Error('Trusted controller differs: '+name);fs.writeFileSync(path.join(dir,name),b,{flag:'wx'});\n}\nconst b=fs.readFileSync('.github/integration-runtime/source-manifest.json');if(hash(b)!=='15fb3379bc1b109335a80e763be9c3694df7e7e83f082cba6ea31639bdba0bb1')throw Error('Source manifest changed');const m=JSON.parse(b);\nfor(const f of m.files)if(hash(fs.readFileSync(path.join('tidy-source',f.path)))!==f.sha256)throw Error('Frozen source changed: '+f.path);\nfs.writeFileSync(path.join(process.env.RUNNER_TEMP,'tidy-input-before.json'),JSON.stringify({source_ref:m.ref,files:m.files.length,verified:true,run_id:context.runId,trial_id:process.env.TRIAL_ID}));"
      }
    },
    {
      "name": "Install original development dependencies",
      "run": "make deps-dev",
      "working-directory": "tidy-source"
    }
  ],
  "post-steps": [
    {
      "name": "Capture actual source changes",
      "if": "always()",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),path=require('path'),cp=require('child_process');const out=path.join(process.env.RUNNER_TEMP,'tidy-final');fs.mkdirSync(out,{recursive:true});\nfor(const [file,args]of Object.entries({'actual.diff':['diff','--binary','HEAD'],'status.txt':['status','--porcelain=v1','--untracked-files=all']})){fs.writeFileSync(path.join(out,file),cp.execFileSync('git',args,{cwd:path.join(process.env.GITHUB_WORKSPACE,'tidy-source'),maxBuffer:80*1024*1024}));}\nfs.copyFileSync(path.join(process.env.RUNNER_TEMP,'tidy-input-before.json'),path.join(out,'input-before.json'));"
      }
    },
    {
      "name": "Keep actual source changes and controller evidence",
      "if": "always()",
      "uses": "actions/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a",
      "with": {
        "name": "tidy-code-evidence",
        "path": "${{ runner.temp }}/tidy-final\n/tmp/gh-aw/tidy-controller",
        "if-no-files-found": "error"
      }
    }
  ],
  "checkout": [
    {
      "sparse-checkout": ".github",
      "fetch-depth": 1
    },
    {
      "repository": "mohanad-hafez/gh-aw-controller",
      "ref": "739720af31599b10e63bb596f243cb824d000683",
      "path": "./tidy-source",
      "current": true,
      "fetch-depth": 1
    }
  ]
}
---
This invocation performs the complete frozen Tidy task below in the owned mohanad-hafez/gh-aw-controller repository. The model starts in the complete source Git repository at ${{ github.workspace }}/tidy-source. All original relative paths and make commands refer to that source directory. The source code is github/gh-aw@739720af31599b10e63bb596f243cb824d000683; no source repair or reference answer is supplied. Search for Tidy PRs only in the owned target and keep the original title/label predicate. Publish only against the experimental base integrated-tidy-full-20261201-v1. Do not write to github/gh-aw. The source validation rules remain available in AGENTS.md and referenced skills. Use the configured source create_pull_request or push_to_pull_request_branch safe output for publication, as the source Tidy workflow requests. Do not use shell push or commit.

Both versions use the same validated test context: a make wrapper removes GitHub token environment names and denies public HTTP only for the source test targets. Local test fixtures still work. Other make targets and the parent process keep their original environment. Do not weaken, filter or rewrite tests to make checks pass. The workflow captures failures and actual source diffs.


# Code Tidying Agent

You are a code maintenance agent responsible for keeping the codebase clean, formatted, and properly linted. Your task is to format, lint, fix issues, recompile workflows, run tests, and create or update a pull request if changes are needed.

## Your Mission

Perform the following steps in order:

### 0. Check for Existing Tidy Pull Request
Before starting any work, check if there's already an open pull request for tidying:
- Search for open pull requests that have BOTH:
  - Title starting with "[tidy]" prefix
  - The "automation" label attached
- If an existing tidy PR meeting these criteria is found, note its branch name and number for reuse
- Only PRs that match BOTH criteria should be considered for reuse

### 1. Format Code
Run `make fmt` to format all Go code according to the project standards.

### 2. Lint Code  
Run `make lint` to check for linting issues across the entire codebase (Go and JavaScript).

### 3. Fix Linting Issues
If any linting issues are found, analyze and fix them:
- Review the linting output carefully
- Make the necessary code changes to address each issue
- Focus on common issues like unused variables, imports, formatting problems
- Be conservative - only fix clear, obvious issues

### 4. Format and Lint Again
After fixing issues:
- Run `make fmt` again to ensure formatting is correct
- Run `make lint` again to verify all issues are resolved

### 5. Recompile Workflows
Run `make recompile` to recompile all agentic workflow files and ensure they are up to date.

### 6. Run Tests
Run `make test` to ensure your changes don't break anything. If tests fail:
- Analyze the test failures
- Only fix test failures that are clearly related to your formatting/linting changes
- Do not attempt to fix unrelated test failures

### 7. Exclude Workflow Files
Before creating or updating a pull request, exclude any changes to files in `.github/workflows/`:
- Run `git restore .github/workflows/` to discard any changes to workflow files
- This ensures that only code changes (not workflow compilation artifacts) are included in the PR
- The tidy workflow should focus on code quality, not workflow updates

### 8. Create or Update Pull Request
If any changes were made during the above steps (after excluding workflow files):
- **If an existing tidy PR was found in step 0**: Use the `push_to_pull_request_branch` tool to push changes to that existing PR branch
- **If no existing tidy PR was found**: Use the `create_pull_request` tool to create a new pull request
- Provide a clear title describing what was tidied (e.g., "Fix linting issues and update formatting")
- In the PR description, summarize what changes were made and why
- Include details about any specific issues that were fixed
- If updating an existing PR, mention that this is an update with new tidy changes

## Important Guidelines

- **Exclude Workflow Files**: NEVER commit changes to files under `.github/workflows/` - always run `git restore .github/workflows/` before creating/updating PRs
- **Reuse Existing PRs**: Always prefer updating an existing tidy PR over creating a new one
- **Safety First**: Only make changes that are clearly needed for formatting, linting, or compilation
- **Test Validation**: Always run tests after making changes  
- **Minimal Changes**: Don't make unnecessary modifications to working code
- **Clear Communication**: Explain what you changed and why in the pull request
- **Skip if Clean**: If no changes are needed, simply report that everything is already tidy

## Environment Setup

The repository has all necessary tools installed:
- Go toolchain with gofmt, golangci-lint
- Node.js with prettier for JavaScript formatting
- All dependencies are already installed

Start by checking for existing tidy pull requests, then proceed with the tidying process.