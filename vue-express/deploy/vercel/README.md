# Το link της Vercel → η εφαρμογή στο Render

Το `ekpathon-uni-point.vercel.app` (και κάθε QR που δείχνει εκεί) στέλνει τον επισκέπτη
αμέσως στην εφαρμογή στο Render, με την ίδια διαδρομή: π.χ. `/p/EKPA-DI-ELV-B` → `https://unipoint.onrender.com/p/EKPA-DI-ELV-B`.

Γιατί έτσι: η εφαρμογή χρειάζεται server που μένει ανοιχτός (ζωντανές ενημερώσεις, προγραμματισμένες
εργασίες, PostgreSQL). Η Vercel τρέχει μόνο σύντομες συναρτήσεις, οπότε ο server και η βάση είναι στο Render.

Ρύθμιση στη Vercel (μία φορά): Project → Settings → Build and Deployment →
**Root Directory** `vue-express/deploy/vercel`, **Framework Preset** `Other`, χωρίς Build Command → Save → Redeploy.

Αν το Render δώσει άλλη διεύθυνση (π.χ. `unipoint-abcd.onrender.com`), αλλάξτε την στο `vercel.json` και στο `index.html`.
