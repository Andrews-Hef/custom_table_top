save
 ## Overview
 
 ## Global rules
 - Never use a proprietary code in any case in the project
 - Always ask for validation of the solution before doing any change
 - For all documentation and code always write in english
 - Don't over comment
 - Don't use emoji
 - For all the architecture changes write it in the Architecture.md
 - For all revelant changes write it in the README.md
 - Don't overpass any testing/linting rules
 - Notify all impacts after changes
 
 ## Architecture
 - This project will be hosted on gitlab
 - The CI gitlab is used for building images and packages when advisable
 - Devcontainers are set to simplify the use of the project
 
 ## Security
 - The code must be secured as much as possible
 - Warn when you see a big issue in the code even if the task isn't link to that
 - .env files are for productions purposes
 - .env.dev files are for devlopment purposes
 

 
 -------------
 
 ## Python
 - Do a ruff checks and ruff format after changes
 - Don't use the any type
 - The filenames are in snake_case

 - Do DocStringm
 - Forbid the adding of ruff ignore
 
 ## JS
 - Do a bun check and bun boundaries and bun typecheck after changes
 - Don't use the any type
 - The filenames are in CamelCase
 - Do JsDoc with types
 - forbid the adding of biome-ignore
 
 
 ----