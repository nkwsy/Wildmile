"use client";
// Server components need this file for component={Link}. Since Next.js 16,
// next/link is a plain function there, and React can't pass that to Mantine.
import Link from "next/link";

export default Link;
