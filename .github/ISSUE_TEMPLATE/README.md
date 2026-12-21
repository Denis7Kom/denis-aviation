# Issue forms

GitHub Issue Forms (YAML) that replace the earlier Markdown templates `bug.md` and `feature.md`. Their sections (observed and expected behavior, reproduction, impact and evidence, acceptance criteria; user need, scope, dependencies, verification) are kept as form fields.

| File                                     | Use for                                                                                               |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [bug.yml](bug.yml)                       | A reproducible defect or accessibility barrier                                                        |
| [feature.yml](feature.yml)               | A new or unfinished functional or nonfunctional requirement                                           |
| [task.yml](task.yml)                     | A small, well-defined piece of work                                                                   |
| [enhancement.yml](enhancement.yml)       | Improving existing behavior without changing its purpose                                              |
| [documentation.yml](documentation.yml)   | Adding or correcting documentation                                                                    |
| [technical_debt.yml](technical_debt.yml) | Maintainability, dependency or structure problems                                                     |
| [config.yml](config.yml)                 | Disables blank issues; links to private vulnerability reporting and to [SUPPORT.md](../../SUPPORT.md) |

Every form asks for priority, affected components, requirement references where they apply, and acceptance criteria. Labels used by the forms are the ones that already exist in the repository (`bug`, `enhancement`, `documentation`); do not create labels from here.

Security problems never go into an issue. The chooser sends them to GitHub private vulnerability reporting, which must be enabled in the repository security settings; see [SECURITY.md](../../SECURITY.md).
