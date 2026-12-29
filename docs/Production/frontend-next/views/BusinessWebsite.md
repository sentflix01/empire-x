# frontend-next/views/BusinessWebsite.tsx

## 1. What is this?

**Screen component (view layer).** Website texts (`/business/website?business=<id>`): the owner changes the words, prices
and photos of one business's published website without opening the Studio.

## 2. Why does it exist?

This editor was inside Edit Profile, where people did not look for it. Everything about a business is in My business
(`project-brain/DECISIONS.md`, 2026-12-29).

## 3. What does it do?

Shows `components/profile/WebsiteSectionsPanel.tsx` for that business only. Without `?business=` it offers every website
of the owner. Adding, removing or reordering sections stays in the Studio.

## 4. What does it touch?

**API endpoints:** `/api/showrooms` (through `entities.Showroom`)

**Source file:** `frontend-next/views/BusinessWebsite`
