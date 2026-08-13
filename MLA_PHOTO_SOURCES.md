# MLA portrait source

The application uses the official Tamil Nadu Legislative Assembly NeVA member
directory portraits for serving members of the 17th Assembly:

`https://cms.neva.gov.in/NeVA/TN/FileStructures//Member/{OFFICIAL_IMAGE}`

Each exact URL is stored with its constituency record in `backend/seed/seats.json`
and is paired with that member's official NeVA profile URL. Vacant constituencies
do not receive a portrait URL. The frontend falls back to an initials avatar
whenever an official image is unavailable.

Source directory: `https://tnla.neva.gov.in/ContactDirectory/MenuContactDirec`

Verified: 7 August 2026.
