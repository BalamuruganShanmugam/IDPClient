# Bold IDP Creator File Assessment

## Scope reviewed

- .cursorrules
- .github/copilot-instructions.md
- .harness
- .ai
- .prompt
- architecture governance files
- creator files
- repository-specific AI configuration

## Findings

| Item | Status | Reason | Impact | Recommendation | Target state |
|---|---|---|---|---|---|
| .cursorrules | Missing | No local file was found | No cursor-specific creator guidance | Create only if a host-specific pointer is needed | Keep as optional host pointer |
| .github/copilot-instructions.md | Missing locally | Only present in the reference harness | No GitHub Copilot creator guidance in the repo | Add only if the team uses GitHub Copilot directly | Keep as host-specific pointer if needed |
| .harness | Missing | No legacy harness root file found | No legacy creator lane to migrate | Use .agent/ instead | Replace with .agent/ governance |
| .ai | Missing | No AI creator folder found | No separate prompt lane to maintain | Do not invent a second creator system | Consolidate under .agent/ and openspec/prompts/ |
| .prompt | Missing | No prompt root folder found | Prompt material already lives in openspec/prompts/ | Keep prompt assets in OpenSpec | Consolidate and version in openspec/prompts/ |
| .agent/ | Present | Canonical control-plane lane | Strong foundation for governance | Keep and extend | Canonical home for creator governance |
| openspec/prompts/ | Present | Versioned prompt library already exists | Good source organization | Keep as the prompt source of truth | Continue as canonical prompt library |
| .reference_harness/ | Present | External benchmark only | Useful comparison baseline | Do not convert into active governance | Retain only as reference |

## Assessment summary

- The repository does not have a competing creator-file system that needs to be preserved.
- The correct target state is a single canonical .agent control plane plus the OpenSpec prompt library.
- Additional host-specific pointers should be added only if the workflow demands them.
