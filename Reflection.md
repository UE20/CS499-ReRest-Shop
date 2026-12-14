# Reflection: ReRest Shop

## 1. Project overview and outcome
I built ReRest Shop, a small online store for ReRest, which is the restroom finder website I am building for my senior project. The shop sells hygiene kits, wipes and sanitizer. It uses React for the front end, Express for the API and PostgreSQL for the database. Compared to my proposal, I did not add Stripe, so checkout is a demo for now. I also removed the footer links because the main ReRest site is not live yet.

## 2. Technical growth
I learned how React talks to Express using fetch, and how Express gets the data from PostgreSQL and sends it back as JSON. The hardest part for me was the back end, especially the database. Connecting everything together in an organized and safe way was new for me and I am not an expert in it yet. It made more sense when I changed a price on the site and then saw the same change in the database with psql.

## 3. A problem I solved
The product photos were not showing. When I looked into it, the image paths were wrong because the site runs under /CS499-ReRest-Shop/ on GitHub Pages. I fixed it by adding the base path to the image links, and after that all the photos loaded.

## 4. A design decision
At first the address was saved as one list, because I wanted to keep it simple and I did not have an address suggestion API. After feedback, I split the address into separate parts: street, apt, city, state and ZIP. Now each part is checked on its own, the state can be typed or picked from a list, and it is easier to read and search later. The trade off was more fields and more work, but it is cleaner and more realistic.

## 5. Use of AI and other resources
I used Claude and Claude Code to help plan the structure, write and fix parts of the code, and explain errors I did not understand. I also looked at other people's work and examples to get ideas for how to build something like this. AI helped me move faster, but sometimes I moved too fast and had to go back and understand what the code was doing. I understand the overall flow and the database tables best. I understand the order transaction code the least.

## 6. Testing, accessibility and security
I added 6 automated API tests and a manual test plan in the README. For accessibility, all inputs have labels, images have alt text and buttons show focus. For security, passwords are hashed with bcrypt, SQL queries are parameterized, input is checked in React and again in Express, and the .env file is not on GitHub. What I would improve is adding login tokens (JWT) so the server checks who is an admin, not only React.

## 7. Time and process management
When each milestone came out on Blackboard, I made a plan for it. During the week I worked on building and fixing errors and bugs, and I looked at other people's work as a reference. Next time I would focus on finishing the main parts first and make sure they work before I start the smaller details.

## 8. Looking ahead
To make this a real product people can use, I would connect it to Stripe and host the API and database online. I would also add the shop to the main ReRest map website so people can buy a kit when they need one, even in urgent cases. I would make the back end more secure. The skill I want to grow most is back end development and security.