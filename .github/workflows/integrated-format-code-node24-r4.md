---
{
  "name": "Formatting code node24 r4",
  "run-name": "Formatting code ${{ inputs.trial_id }}",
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
        "integrated-format-node24-20261215-r4"
      ]
    },
    "status-comment": false,
    "reaction": "none",
    "roles": "all"
  },
  "if": "github.event_name == 'workflow_dispatch' && github.repository == 'mohanad-hafez/gh-aw-controller' && github.ref_name == 'integrated-format-node24-20261215-r4'",
  "runs-on": "ubuntu-24.04",
  "timeout-minutes": 20,
  "permissions": {
    "contents": "read",
    "issues": "read",
    "pull-requests": "read",
    "actions": "read",
    "copilot-requests": "write"
  },
  "concurrency": {
    "group": "integrated-format-source-task-v1",
    "cancel-in-progress": false,
    "job-discriminator": "${{ github.run_id }}"
  },
  "engine": {
    "id": "copilot",
    "model": "gpt-4.1",
    "harness": {
      "use": "format_phase_controller.cjs",
      "max-retries": 0
    },
    "env": {
      "FORMAT_SOURCE_ROOT": "${{ github.workspace }}/format-source",
      "FORMAT_MAKEFILE_SHA256": "bfe406f21bb641b3f952825b5a749e898e4964eab12e3f3dc3d85c1549488628",
      "GH_AW_AWF_CONFIG_PATH": "${{ runner.temp }}/gh-aw/awf-config.json",
      "FORMAT_TEST_BRIDGE_SOCKET": "/tmp/gh-aw/format-test-worker.sock",
      "GOMODCACHE": "${{ github.workspace }}/format-source/.integration-test-cache/mod",
      "GOCACHE": "${{ github.workspace }}/format-source/.integration-test-cache/build",
      "npm_config_cache": "${{ github.workspace }}/format-source/.integration-test-cache/npm",
      "GH_AW_ENGINE_CWD": "${{ github.workspace }}/format-source"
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
      ],
      "mode": "local"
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
      "base-branch": "integrated-format-node24-20261215-r4",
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
        "model": "gpt-4.1",
        "max-turns": 3,
        "env": {
          "GH_AW_ENGINE_CWD": "${{ github.workspace }}"
        }
      },
      "report-as-issue": false,
      "continue-on-error": false
    },
    "jobs": {
      "record-format-ready": {
        "description": "Record original Tidy step0 PR inspection. Store data only; workflow runs first make fmt.",
        "permissions": {
          "contents": "read"
        },
        "runs-on": "ubuntu-24.04",
        "inputs": {
          "stage_result": {
            "description": "ready_for_format",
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
        "output": "Source PR inspection recorded.",
        "steps": [
          {
            "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
            "with": {
              "script": "const fs=require('fs');const output=JSON.parse(fs.readFileSync(process.env.GH_AW_AGENT_OUTPUT,'utf8'));const ready=output.items.filter(x=>x.type==='record_format_ready');if(ready.length!==1||ready[0].stage_result!=='ready_for_format'||!String(ready[0].reason||'').trim())throw Error('Invalid source phase datum');"
            }
          }
        ],
        "if": "(!cancelled()) && needs.agent.result == 'success' && needs.detection.result == 'success' && needs.detection.outputs.detection_success == 'true' && contains(needs.agent.outputs.output_types, 'record_format_ready')"
      }
    },
    "steer": true
  },
  "steps": [
    {
      "name": "Setup source Node runtime",
      "uses": "actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1",
      "with": {
        "node-version": "24.22.3",
        "package-manager-cache": false
      }
    },
    {
      "name": "Setup source Go runtime",
      "uses": "actions/setup-go@924ae3a1cded613372ab5595356fb5720e22ba16",
      "with": {
        "go-version": "1.27.4",
        "cache": false
      }
    },
    {
      "name": "Verify complete formatter source and stage pinned runtime",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "env": {
        "TRIAL_ID": "${{ inputs.trial_id }}"
      },
      "with": {
        "script": "const fs=require('fs'),path=require('path'),assert=require('assert/strict'),c=require('crypto'),hash=b=>c.createHash('sha256').update(b).digest('hex'),actions=process.env.RUNNER_TEMP+'/gh-aw/actions';assert.equal(hash(fs.readFileSync(actions+'/copilot_harness.cjs')),'d2fb9894d0ec0b7ab70880a455491b3a2bfa64fb81f01ed02de0fba3112bb2b6');for(const [name,h]of Object.entries({\"format_node24.cjs\":\"603808e57daa5dfc288abf199efee0d47c9b9afaf7b1138400123de411b49f53\",\"format_environment_guard.cjs\":\"a65682e0411fbccee174b092889022375875054784d7362f8093c3349459dc11\",\"format_isolated_test_worker.cjs\":\"397ca44ca92838d6680c5a6f75cece9d1bb41e9997bf89165d184b6ad62ed3ee\",\"format_make_context.cjs\":\"f349691ff55eb47753fa91c544bf6160bf459d69e175f01af5f597aeab5eecf0\",\"format_original_harness.cjs\":\"6c38ccd92d04a0d6e53452273b0c29c9c3c09e3339ffadaf6a0e76ae3eb7d501\",\"format_phase_controller.cjs\":\"048518596553624a1056612280c6d16c6f3ca749480a1f5316cb6014cef1ef15\",\"format_test_bridge.cjs\":\"aa42ed7a1deeba65cd794d48f1db3dfee956535e3ede5fb5230a7c78354e7cb5\",\"format_test_bridge.test.cjs\":\"f1a2f6041714855663cd8098889907efaf8d58e6bf71f4fe0ffb6c0427b270ea\",\"integrated_auto_harness.cjs\":\"02f7b5694a43afaa337ebb85f71f8e254e58dd1ac185f72a71ad9289a22eff36\",\"LICENSE.gh-aw\":\"2510b446bc1f0cf9702453075d20cd88631e20e5642658edb7325d9c1eb534f7\",\"lock_native_phase_harness.cjs\":\"cb69721038e819202f7cd67d4002fcbe741063c6867a1cc74bae6cfafbf18e13\",\"lock_phase_controller.cjs\":\"3b398deb145df67f910be5c34a1f95a46f4c4d567be8300dab31fdeed6a855e7\",\"lock_phase_evidence.cjs\":\"123160830d886ea9ead231b9ec2bf35d1083a10c5f68f51e3cd3b7f41172b6d0\",\"lock_phase_output_scope.cjs\":\"6721e698b15bb4ffef18f2d3a0efbcc32dfa99f602efd9fcd6cdb0f6d737a60f\",\"source-manifest.json\":\"fae6a69be02d78a317fd921f95a3cf5077ab9e9d93d39d20fcce9d38ce9039fb\"})){const b=fs.readFileSync('.github/integration-runtime/'+name);assert.equal(hash(b),h,name);fs.writeFileSync(actions+'/'+name,b,{flag:'wx'});}const m=JSON.parse(fs.readFileSync(actions+'/source-manifest.json'));for(const f of m.files)assert.equal(hash(fs.readFileSync('format-source/'+f.path)),f.sha256,f.path);for(const n of ['mod','build','npm'])fs.mkdirSync('format-source/.integration-test-cache/'+n,{recursive:true});fs.appendFileSync('format-source/.git/info/exclude','\\n.integration-test-cache/\\n');fs.writeFileSync(process.env.RUNNER_TEMP+'/format-input-before.json',JSON.stringify({source_ref:m.ref,files:m.files.length,verified:true,run_id:context.runId,trial_id:process.env.TRIAL_ID}));"
      }
    },
    {
      "name": "Bind immutable formatter base",
      "working-directory": "format-source",
      "env": {
        "SOURCE_REF": "789cc9c2da60fca3b4e0396591c7179be3b5d9eb"
      },
      "run": "set -euo pipefail\ntest \"$(git rev-parse HEAD)\" = \"$SOURCE_REF\"\ngit update-ref refs/remotes/origin/main \"$SOURCE_REF\"\ntest \"$(git rev-parse origin/main)\" = \"$SOURCE_REF\"\n"
    },
    {
      "name": "Bind private source dependency caches",
      "run": "set -euo pipefail\necho \"GOMODCACHE=$GITHUB_WORKSPACE/format-source/.integration-test-cache/mod\" >> \"$GITHUB_ENV\"\necho \"GOCACHE=$GITHUB_WORKSPACE/format-source/.integration-test-cache/build\" >> \"$GITHUB_ENV\"\necho \"npm_config_cache=$GITHUB_WORKSPACE/format-source/.integration-test-cache/npm\" >> \"$GITHUB_ENV\"\necho \"GOROOT=$(go env GOROOT)\" >> \"$GITHUB_ENV\"\n"
    },
    {
      "name": "Install original development dependencies",
      "run": "make deps-dev",
      "working-directory": "format-source"
    },
    {
      "name": "Bind source-installed native tools for both arms",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),path=require('path'),cp=require('child_process'),c=require('crypto'),hash=b=>c.createHash('sha256').update(b).digest('hex'),gopath=cp.execFileSync('go',['env','GOPATH'],{encoding:'utf8'}).trim(),main='/tmp/gh-aw/format-installed-tools',tests=process.env.RUNNER_TEMP+'/format-native-tools';fs.mkdirSync(main,{recursive:true});fs.mkdirSync(tests,{recursive:true});const node24=require(path.join(process.env.RUNNER_TEMP,'gh-aw/actions/format_node24.cjs')).stage(main,tests);const tools={};for(const name of [\"actionlint\",\"gosec\",\"govulncheck\",\"gopls\",\"golangci-lint\",\"shellcheck\"]){fs.copyFileSync(path.join(gopath,'bin',name),main+'/'+name);fs.chmodSync(main+'/'+name,0o755);tools[name]=hash(fs.readFileSync(main+'/'+name));}fs.copyFileSync(main+'/actionlint',tests+'/actionlint');fs.chmodSync(tests+'/actionlint',0o755);fs.writeFileSync(main+'/manifest.json',JSON.stringify({source_ref:'789cc9c2da60fca3b4e0396591c7179be3b5d9eb',sha256:tools['golangci-lint'],actionlint_sha256:tools.actionlint,tools,node24}));fs.writeFileSync(tests+'/manifest.json',JSON.stringify({source_ref:'789cc9c2da60fca3b4e0396591c7179be3b5d9eb',sha256:tools.actionlint,node24}));"
      }
    },
    {
      "name": "Bind identical captured dependency setup",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),path=require('path'),assert=require('assert/strict'),c=require('crypto'),cp=require('child_process'),hash=b=>c.createHash('sha256').update(b).digest('hex');const bytes=fs.readFileSync('.github/integration-input/prepared-manifest.json');assert.equal(hash(bytes),'a101009c52de59d6702acdd4e406f6cea5faf3488a5718b14de1dbe8bc20fbf6');const m=JSON.parse(bytes);for(const f of m.dependencyFiles){const b=fs.readFileSync('.github/integration-input/'+f.input);assert.equal(hash(b),f.sha256);fs.writeFileSync('format-source/'+f.path,b);}for(const f of m.files)assert.equal(hash(fs.readFileSync('format-source/'+f.path)),f.sha256,f.path);const out=process.env.RUNNER_TEMP+'/format-prepared-input';fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/MANIFEST.json',bytes);fs.writeFileSync(out+'/initial.diff',cp.execFileSync('git',['diff','--binary','HEAD'],{cwd:'format-source',maxBuffer:30000000}));"
      }
    },
    {
      "name": "Run Linux bridge guards and start the per-job test worker",
      "env": {
        "FORMAT_SOURCE_ROOT": "${{ github.workspace }}/format-source"
      },
      "run": "set -euo pipefail\nnode --test \"$RUNNER_TEMP/gh-aw/actions/format_test_bridge.test.cjs\" > \"$RUNNER_TEMP/gh-aw/format-bridge-unit-tests.log\" 2>&1\ndocker pull 'ghcr.io/github/gh-aw-firewall/agent:0.29.11@sha256:8774a73c351395b41d2ad0af4ddb4689007c67de3cd08bd9f43bb8a0e300690e'\nnode \"$RUNNER_TEMP/gh-aw/actions/format_test_bridge.cjs\" </dev/null > \"$RUNNER_TEMP/gh-aw/format-test-worker-launch.log\" 2>&1 &\necho \"$!\" > \"$RUNNER_TEMP/gh-aw/format-test-worker.pid\"\nfor i in $(seq 1 100); do\n  if test -S /tmp/gh-aw/format-test-worker.sock && test -f \"$RUNNER_TEMP/gh-aw/format-test-worker/READY.json\"; then exit 0; fi\n  sleep 0.1\ndone\necho 'Test worker did not start.' >&2\nexit 1\n"
    }
  ],
  "post-steps": [
    {
      "name": "Stop only this job test worker",
      "if": "always()",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),assert=require('assert/strict');const file=process.env.RUNNER_TEMP+'/gh-aw/format-test-worker.pid';if(fs.existsSync(file)){const pid=Number(fs.readFileSync(file,'utf8').trim());assert(Number.isInteger(pid)&&pid>1);const proc='/proc/'+pid+'/cmdline';if(fs.existsSync(proc)){const argv=fs.readFileSync(proc,'utf8').split('\\0');assert(argv.includes(process.env.RUNNER_TEMP+'/gh-aw/actions/format_test_bridge.cjs'),'PID is no longer the owned test worker');process.kill(pid,'SIGTERM');}fs.writeFileSync(process.env.RUNNER_TEMP+'/gh-aw/format-worker-stop.json',JSON.stringify({pid,at:new Date().toISOString()}));}"
      }
    },
    {
      "name": "Capture actual source changes",
      "if": "always()",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),path=require('path'),cp=require('child_process');const out=path.join(process.env.RUNNER_TEMP,'format-final');fs.mkdirSync(out,{recursive:true});\nfor(const [file,args]of Object.entries({'actual.diff':['diff','--binary','HEAD'],'status.txt':['status','--porcelain=v1','--untracked-files=all']})){fs.writeFileSync(path.join(out,file),cp.execFileSync('git',args,{cwd:path.join(process.env.GITHUB_WORKSPACE,'format-source'),maxBuffer:80*1024*1024}));}\nfs.copyFileSync(path.join(process.env.RUNNER_TEMP,'format-input-before.json'),path.join(out,'input-before.json'));"
      }
    },
    {
      "name": "Keep actual source changes and controller evidence",
      "if": "always()",
      "uses": "actions/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a",
      "with": {
        "name": "format-v2-code-evidence",
        "path": "${{ runner.temp }}/format-final\n/tmp/gh-aw/format-controller\n${{ runner.temp }}/format-prepared-input/\n${{ runner.temp }}/gh-aw/format-test-worker/\n${{ runner.temp }}/gh-aw/format-bridge-unit-tests.log\n${{ runner.temp }}/gh-aw/format-test-worker-launch.log\n${{ runner.temp }}/gh-aw/format-worker-stop.json",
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
      "ref": "789cc9c2da60fca3b4e0396591c7179be3b5d9eb",
      "path": "./format-source",
      "current": true,
      "fetch-depth": 1
    }
  ],
  "private": true,
  "evals": [
    {
      "id": "tidy_completed",
      "question": "Did the agent run code formatting and tidying tools on the codebase?"
    },
    {
      "id": "pr_created_or_noop",
      "question": "Was a pull request created with formatting and tidying fixes, or was noop used when no changes were needed?"
    }
  ]
}
---
Perform the complete frozen Tidy task below on github/gh-aw@789cc9c2da60fca3b4e0396591c7179be3b5d9eb in the owned mohanad-hafez/gh-aw-controller repository. Search for qualifying existing PRs only in this owned target. Publish only against experimental base integrated-format-node24-20261215-r4. Do not write upstream. Use the source native safe outputs, including the original Copilot reviewer and original PR reuse rules. Both versions receive identical captured dependency setup. Original tests use the same fixed private-temporary-filesystem worker; you choose their timing and receive actual output and exit status. Do not bypass the make wrapper or weaken tests. No expected answer or source repair is supplied.


Use the `reporting` skill when producing a report, issue, or PR comment to follow the formatting guidelines below.

## skill: `reporting`
---
description: Report formatting guidelines for gh-aw workflows (header levels, collapsible details, run-ID links)
---
- Use `###` (or lower) headers only.
- Keep summary and critical actions visible; move long detail into `<details>` blocks.
- Structure reports as: overview → key metrics/issues → collapsible detail → next actions.
- Format run IDs as links: `[§12345](https://github.com/owner/repo/actions/runs/12345)`.
- Include up to 3 most relevant run URLs at end under `**References:**`.
- Do NOT add footer attribution (system adds automatically).

## end skill: `reporting`



# Code Tidying Agent

You are a code maintenance agent responsible for keeping the codebase clean, formatted, and properly linted. Your task is to format, lint, fix issues, recompile workflows, run tests, and create or update a pull request if changes are needed.

## Your Mission

Run each shell command separately. Formatting and linting use the existing `make:*` grant; status inspection uses the exact allowed command `git status`, without flags. Do not combine required commands with helper probes or pipelines. After a denied call, use an explicitly allowed capability or report the limitation through `safeoutputs report_missing_tool` and stop; do not exhaust the denial budget trying variants.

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

**Important — `golangci-lint` sandbox limitation**: `golangci-lint` is not preinstalled in this sandbox and network egress to fetch it is blocked by the firewall. If `make lint` (or `make golint`) reports `golangci-lint is not installed`, this is a known environment limitation — **do not** attempt to install it via `go install`, `curl`, or any other network call. Skip the `golangci-lint`-specific portion of linting and move on immediately; do not retry the install.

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
Before running the full test suite, check if any changes were actually made so far:
```bash
git status
```
- **If `git status` reports a clean working tree** (after steps 1-5): skip the test run entirely — there is nothing to validate and no risk of regression. Proceed directly to step 7/8 and report that everything is already tidy.
- **Otherwise**: run `make test` to ensure your changes don't break anything. If tests fail:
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