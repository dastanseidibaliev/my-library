From a9e0aca04b2c03abfd6c4c6bb47ace880f31ab05 Mon Sep 17 00:00:00 2001
From: LibraryHub <libraryhub@example.invalid>
Date: Sun, 20 Dec 2026 05:27:29 +0600
Subject: [PATCH 8/9] chore: normalize settings files to LF


diff --git a/.env.example b/.env.example
index 99f116c..a1f62ac 100644
--- a/.env.example
+++ b/.env.example
@@ -8,4 +8,4 @@ VITE_API_URL=http://localhost:8080/api
 # ADMIN_PASSWORD=
 # DATA_DIR=./data
 # CORS_ORIGIN=
-# COMMENT_MODERATION_KEY=
+# COMMENT_MODERATION_KEY=
diff --git a/.gitignore b/.gitignore
index b48bd35..69d8a7c 100644
--- a/.gitignore
+++ b/.gitignore
@@ -1,11 +1,11 @@
-node_modules/
-dist/
-data/
-.env
-.env.*
-!.env.example
-*.log
-.vercel/
-.vscode/
-.DS_Store
-dist-local/
+node_modules/
+dist/
+data/
+.env
+.env.*
+!.env.example
+*.log
+.vercel/
+.vscode/
+.DS_Store
+dist-local/
diff --git a/.prettierignore b/.prettierignore
index 66a047f..bdbbf4b 100644
--- a/.prettierignore
+++ b/.prettierignore
@@ -1,7 +1,7 @@
-node_modules
-dist
-public
-data
-src/vendor
-docs/screens
-dist-local/
+node_modules
+dist
+public
+data
+src/vendor
+docs/screens
+dist-local/

From 1ab5f967a48b16e6dd788bb21601defbc2683533 Mon Sep 17 00:00:00 2001
From: LibraryHub <libraryhub@example.invalid>
Date: Sun, 20 Dec 2026 05:27:56 +0600
Subject: [PATCH 9/9] chore: normalize npm lockfile metadata


diff --git a/package-lock.json b/package-lock.json
index 3459881..2911d81 100644
--- a/package-lock.json
+++ b/package-lock.json
@@ -1725,7 +1725,7 @@
         "@rolldown/pluginutils": "^1.0.0"
       },
       "bin": {
-        "rolldown": "./bin/cli.mjs"
+        "rolldown": "bin/cli.mjs"
       },
       "engines": {
         "node": "^20.19.0 || >=22.12.0"
