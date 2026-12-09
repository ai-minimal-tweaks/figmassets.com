"use client";
import { useParams } from "next/navigation";
import { ComponentDocsLoader } from "../library/ComponentDocs";
import { PlaygroundLoader } from "../playground/PlaygroundLoader";

function useParam(name: string) {
  const params = useParams<Record<string, string>>();
  return decodeURIComponent(params?.[name] ?? "");
}

export function PlaygroundRoute() {
  return <PlaygroundLoader slug={useParam("slug")} />;
}

export function ComponentDocsRoute() {
  return <ComponentDocsLoader slug={useParam("slug")} />;
}
