# Financo Website

Welcome to the Financo website project! This is a simple, beginner-friendly static website built with HTML, CSS, and JavaScript.

## Project Structure
- `/index.html` - The homepage of the website.
- `/css/` - Contains styles (like colors and layouts).
- `/js/` - Contains interactive scripts.
- `/calculators/` - Will contain all the financial calculators.
- `/learn/` - Will contain educational articles.
- `/about/` - Will contain the About page.

More instructions will be added as we build the project.

## Publishing pages

Add each new public page's URL on `https://financo-gram.vercel.app` to `sitemap.xml` when you add the page. The **Notify IndexNow** GitHub Actions workflow starts on pushes to `main` and waits for Vercel's successful deployment status before submitting. Its first successful run submits the production sitemap URLs to Bing. Later runs submit URLs added to the sitemap and pages whose HTML changed since the last successful notification.

If a deployment completes without triggering the workflow, run **Notify IndexNow** manually from the **Actions** tab after confirming that `main` is deployed. The workflow checks that the public key file and sitemap match the checkout before submitting.
