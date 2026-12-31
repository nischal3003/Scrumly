# Scrum Master (Scrumly)

Scrum boards, sprints and backlog on top of ERPNext Projects and Tasks. The UI is a React app served at `/scrum`.

## Requirements

- Frappe v15 and ERPNext v15
- Node and yarn, as set up by bench

## Install on a new server

```bash
cd $PATH_TO_YOUR_BENCH
bench get-app https://github.com/nischal3003/Scrumly.git --branch main
bench --site <site> install-app scrum_master
bench --site <site> migrate
bench build --app scrum_master
bench restart
```

Then open `http://<server-address>:<port>/scrum`. No IP address or site name is configured in the code.

## Update an existing install

```bash
bench --site <site> backup
cd apps/scrum_master && git pull && cd ../..
bench --site <site> migrate
bench build --app scrum_master
bench restart
```

## Data

This repository holds code only. Projects, tasks, sprints, boards and users stay in the site's database.
To move them to another server, take `bench --site <site> backup --with-files` and restore it there.

## Roles

| Role | Tasks | Sprints and boards | Projects |
|---|---|---|---|
| Scrum Master | create, edit, delete | create, edit, delete | create, edit, delete own |
| Scrum Developer | create, edit | view | view |
| Scrum Viewer | view | view | view |

- Assign roles in each user's User record. Nobody is made Scrum Master automatically.
- Scrum roles see only projects that list them under Users (or that they created), with those projects' sprints, tasks and time. A task assigned to you is always visible.
- Developers see only their own time entries. Nobody approves their own time.
- The Project Time Summary report gives hours by project and member.
- System Manager and Projects Manager see everything.
- ERPNext's own roles (for example Projects User) still grant their usual access on top of these.
- On upgrade, the old `Scrum User` role is renamed to `Scrum Developer`.

## Frontend development

```bash
cd apps/scrum_master/scrum
yarn dev
```

`yarn build` writes to `scrum_master/public/scrum` and `scrum_master/www/scrum.html`; commit both.

## License

agpl-3.0
