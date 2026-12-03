---
{
  "name": "Tidy code v4",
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
        "integrated-tidy-full-20261203-v4"
      ]
    },
    "status-comment": false,
    "reaction": "none",
    "roles": "all"
  },
  "if": "github.event_name == 'workflow_dispatch' && github.repository == 'mohanad-hafez/gh-aw-controller' && github.ref_name == 'integrated-tidy-full-20261203-v4'",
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
    "group": "integrated-tidy-source-task-v4",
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
      "GH_AW_AWF_CONFIG_PATH": "${{ runner.temp }}/gh-aw/awf-config.json",
      "TIDY_TEST_BRIDGE_SOCKET": "/tmp/gh-aw/tidy-test-worker.sock",
      "GOMODCACHE": "${{ github.workspace }}/tidy-source/.integration-test-cache/mod",
      "GOCACHE": "${{ github.workspace }}/tidy-source/.integration-test-cache/build",
      "npm_config_cache": "${{ github.workspace }}/tidy-source/.integration-test-cache/npm",
      "GH_AW_ENGINE_CWD": "${{ github.workspace }}/tidy-source"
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
      "mode": "gh-proxy"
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
      "base-branch": "integrated-tidy-full-20261203-v4",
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
        "script": "const fs=require('fs'),path=require('path'),c=require('crypto'),assert=require('assert/strict'),hash=x=>c.createHash('sha256').update(x).digest('hex');const actions=process.env.RUNNER_TEMP+'/gh-aw/actions';assert.equal(hash(fs.readFileSync(actions+'/copilot_harness.cjs')),'d2fb9894d0ec0b7ab70880a455491b3a2bfa64fb81f01ed02de0fba3112bb2b6');for(const [name,expected]of Object.entries({\"integrated_auto_harness.cjs\":\"02f7b5694a43afaa337ebb85f71f8e254e58dd1ac185f72a71ad9289a22eff36\",\"LICENSE.gh-aw\":\"2510b446bc1f0cf9702453075d20cd88631e20e5642658edb7325d9c1eb534f7\",\"lock_native_phase_harness.cjs\":\"cb69721038e819202f7cd67d4002fcbe741063c6867a1cc74bae6cfafbf18e13\",\"lock_phase_controller.cjs\":\"3b398deb145df67f910be5c34a1f95a46f4c4d567be8300dab31fdeed6a855e7\",\"lock_phase_evidence.cjs\":\"123160830d886ea9ead231b9ec2bf35d1083a10c5f68f51e3cd3b7f41172b6d0\",\"lock_phase_output_scope.cjs\":\"6721e698b15bb4ffef18f2d3a0efbcc32dfa99f602efd9fcd6cdb0f6d737a60f\",\"source-manifest.json\":\"15fb3379bc1b109335a80e763be9c3694df7e7e83f082cba6ea31639bdba0bb1\",\"tidy_environment_guard.cjs\":\"85317bbd4c39c67b8339666004a61cd589657122adc7d312c04eddd4326f0c75\",\"tidy_isolated_test_worker.cjs\":\"a4bd871cb20598f6b836bd122edbe7f5cbf5c5de71be3ac13d80f5866e6e33eb\",\"tidy_make_context.cjs\":\"2777e0a163457283b1677e575a13b8b8730090158de465c91f5555204714bec0\",\"tidy_original_harness.cjs\":\"dbc1e7567f8f19a45c00a08be49a9c592873ec0a3597aa293ea0bdcf3133b684\",\"tidy_phase_controller.cjs\":\"4d9467ef061ffe5af9634dc02b2257cc7a6d20fa09db4130ff060aa9c548c58d\",\"tidy_test_bridge.cjs\":\"721bc0c55ed398e63df654a13dfab327e1895a7eadd5d95393163a0e13fac578\",\"tidy_test_bridge.test.cjs\":\"634dd88b6599d5f46cf6e99997fc7832ce725c15a25e37a955928525f9e46ac1\"})){const b=fs.readFileSync('.github/integration-runtime/'+name);assert.equal(hash(b),expected);fs.writeFileSync(actions+'/'+name,b,{flag:'wx'});}const m=JSON.parse(fs.readFileSync(actions+'/source-manifest.json'));for(const f of m.files)assert.equal(hash(fs.readFileSync(path.join('tidy-source',f.path))),f.sha256,f.path);fs.writeFileSync(process.env.RUNNER_TEMP+'/tidy-input-before.json',JSON.stringify({source_ref:m.ref,files:m.files.length,verified:true,run_id:context.runId,trial_id:process.env.TRIAL_ID}));for(const name of ['mod','build','npm'])fs.mkdirSync('tidy-source/.integration-test-cache/'+name,{recursive:true});fs.appendFileSync('tidy-source/.git/info/exclude','\\n.integration-test-cache/\\n');"
      }
    },
    {
      "name": "Bind private source dependency caches",
      "run": "set -euo pipefail\necho \"GOMODCACHE=$GITHUB_WORKSPACE/tidy-source/.integration-test-cache/mod\" >> \"$GITHUB_ENV\"\necho \"GOCACHE=$GITHUB_WORKSPACE/tidy-source/.integration-test-cache/build\" >> \"$GITHUB_ENV\"\necho \"npm_config_cache=$GITHUB_WORKSPACE/tidy-source/.integration-test-cache/npm\" >> \"$GITHUB_ENV\"\necho \"GOROOT=$(go env GOROOT)\" >> \"$GITHUB_ENV\"\n"
    },
    {
      "name": "Install original development dependencies",
      "run": "make deps-dev",
      "working-directory": "tidy-source"
    },
    {
      "name": "Install source-locked lint dependencies before sandbox",
      "run": "npm ci --prefix eslint-factory\n",
      "working-directory": "tidy-source"
    },
    {
      "name": "Resolve source npx formatter before sandbox",
      "working-directory": "tidy-source",
      "run": "set -euo pipefail\nnpx --yes prettier --version\nnpx --offline prettier --version\n"
    },
    {
      "name": "Stage installed source Go linter for sandbox",
      "run": "set -euo pipefail\nmkdir -p /tmp/gh-aw/tidy-installed-tools\ncp \"$(go env GOPATH)/bin/golangci-lint\" /tmp/gh-aw/tidy-installed-tools/golangci-lint\n/tmp/gh-aw/tidy-installed-tools/golangci-lint --version\nnode -e 'const fs=require(\"fs\"),crypto=require(\"crypto\"),p=\"/tmp/gh-aw/tidy-installed-tools/\";fs.writeFileSync(p+\"manifest.json\",JSON.stringify({sha256:crypto.createHash(\"sha256\").update(fs.readFileSync(p+\"golangci-lint\")).digest(\"hex\")}));'\n"
    },
    {
      "name": "Cache exact source runtime validation metadata",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),cp=require('child_process'),rows=[];fs.mkdirSync('/tmp/gh-aw/tidy-controller',{recursive:true});for(const spec of [\"@sentry/mcp-server@0.33.0\",\"agentdb@alpha\",\"ruflo@latest\",\"astro\"]){const r={spec};rows.push(r);for(const [key,args]of [['online',['view','--',spec,'name']],['offline',['--offline','view','--',spec,'name']],['version',['--offline','view','--',spec,'version']]]){const x=cp.spawnSync('npm',args,{encoding:'utf8',timeout:120000});r[key]={exit_code:x.status,stdout:x.stdout,stderr:x.stderr,error:x.error?.message||null};fs.writeFileSync('/tmp/gh-aw/tidy-controller/npm-metadata-setup.json',JSON.stringify(rows,null,2));if(x.status!==0)throw Error('Source package metadata unavailable: '+spec+' '+key);}}"
      }
    },
    {
      "name": "Bind identical source setup input",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),path=require('path'),cp=require('child_process'),c=require('crypto'),assert=require('assert/strict'),hash=x=>c.createHash('sha256').update(x).digest('hex'),source='tidy-source';const schema=fs.readFileSync('.github/integration-input/github-workflow-schema.json');assert.equal(hash(schema),'1fb0c9312c3b89cb4e2475d48e8fd7706a63faf0d4d43586cedde11359290b32');fs.writeFileSync(source+'/pkg/workflow/schemas/github-workflow.json',schema);const manifest=JSON.parse(fs.readFileSync('.github/integration-runtime/source-manifest.json')),prepared=manifest.files.map(f=>({path:f.path,sha256:hash(fs.readFileSync(path.join(source,f.path)))}));for(const f of prepared){const expected=manifest.files.find(x=>x.path===f.path);if(f.path==='pkg/workflow/schemas/github-workflow.json')assert.equal(f.sha256,'1fb0c9312c3b89cb4e2475d48e8fd7706a63faf0d4d43586cedde11359290b32');else assert.equal(f.sha256,expected.sha256,f.path);}const dir=process.env.RUNNER_TEMP+'/tidy-prepared-input';fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/MANIFEST.json',JSON.stringify({source_ref:manifest.ref,files:prepared,sha256:hash(JSON.stringify(prepared)),schema:'1fb0c9312c3b89cb4e2475d48e8fd7706a63faf0d4d43586cedde11359290b32'}));fs.writeFileSync(dir+'/initial.diff',cp.execFileSync('git',['diff','--binary','HEAD'],{cwd:source,maxBuffer:16000000}));"
      }
    },
    {
      "name": "Run Linux bridge guards and start the per-job test worker",
      "env": {
        "TIDY_SOURCE_ROOT": "${{ github.workspace }}/tidy-source"
      },
      "run": "set -euo pipefail\nnode --test \"$RUNNER_TEMP/gh-aw/actions/tidy_test_bridge.test.cjs\" > \"$RUNNER_TEMP/gh-aw/tidy-bridge-unit-tests.log\" 2>&1\ndocker pull 'ghcr.io/github/gh-aw-firewall/agent:0.29.11@sha256:8774a73c351395b41d2ad0af4ddb4689007c67de3cd08bd9f43bb8a0e300690e'\nnode \"$RUNNER_TEMP/gh-aw/actions/tidy_test_bridge.cjs\" </dev/null > \"$RUNNER_TEMP/gh-aw/tidy-test-worker-launch.log\" 2>&1 &\necho \"$!\" > \"$RUNNER_TEMP/gh-aw/tidy-test-worker.pid\"\nfor i in $(seq 1 100); do\n  if test -S /tmp/gh-aw/tidy-test-worker.sock && test -f \"$RUNNER_TEMP/gh-aw/tidy-test-worker/READY.json\"; then exit 0; fi\n  sleep 0.1\ndone\necho 'Test worker did not start.' >&2\nexit 1\n"
    }
  ],
  "post-steps": [
    {
      "name": "Stop only this job test worker",
      "if": "always()",
      "uses": "actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3",
      "with": {
        "script": "const fs=require('fs'),assert=require('assert/strict');const file=process.env.RUNNER_TEMP+'/gh-aw/tidy-test-worker.pid';if(fs.existsSync(file)){const pid=Number(fs.readFileSync(file,'utf8').trim());assert(Number.isInteger(pid)&&pid>1);const proc='/proc/'+pid+'/cmdline';if(fs.existsSync(proc)){const argv=fs.readFileSync(proc,'utf8').split('\\0');assert(argv.includes(process.env.RUNNER_TEMP+'/gh-aw/actions/tidy_test_bridge.cjs'),'PID is no longer the owned test worker');process.kill(pid,'SIGTERM');}fs.writeFileSync(process.env.RUNNER_TEMP+'/gh-aw/tidy-worker-stop.json',JSON.stringify({pid,at:new Date().toISOString()}));}"
      }
    },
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
        "name": "tidy-v4-code-evidence",
        "path": "${{ runner.temp }}/tidy-final\n/tmp/gh-aw/tidy-controller\n${{ runner.temp }}/tidy-prepared-input/\n${{ runner.temp }}/gh-aw/tidy-test-worker/\n${{ runner.temp }}/gh-aw/tidy-bridge-unit-tests.log\n${{ runner.temp }}/gh-aw/tidy-test-worker-launch.log\n${{ runner.temp }}/gh-aw/tidy-worker-stop.json",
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
  ],
  "private": true
}
---
This invocation performs the complete frozen Tidy task below in the owned mohanad-hafez/gh-aw-controller repository. The model starts in the complete source Git repository at ${{ github.workspace }}/tidy-source. All original relative paths and make commands refer to that source directory. The source code is github/gh-aw@739720af31599b10e63bb596f243cb824d000683; no source repair or reference answer is supplied. Search for Tidy PRs only in the owned target and keep the original title/label predicate. Publish only against the experimental base integrated-tidy-full-20261203-v4. Do not write to github/gh-aw. The source validation rules remain available in AGENTS.md and referenced skills. Use the configured source create_pull_request or push_to_pull_request_branch safe output for publication, as the source Tidy workflow requests. Do not use shell push or commit.

Both versions use the same validated test context: a make wrapper removes GitHub token environment names and denies public HTTP only for the source test targets. Local test fixtures still work. Other make targets and the parent process keep their original environment. Do not weaken, filter or rewrite tests to make checks pass. The workflow captures failures and actual source diffs.

The source test entrypoints use a shared fixed test worker with a private temporary filesystem. You still choose when to run make test and receive its actual output and exit code. Do not bypass the make wrapper. The workflow preserves failures and test assertions. Both versions receive the same captured dependency schema before the task starts.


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