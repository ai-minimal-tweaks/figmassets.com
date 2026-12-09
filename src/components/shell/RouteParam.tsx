"use client";
import { useParams } from "next/navigation";
import { CollectionDetail } from "../library/Collections";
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

export function CollectionRoute() {
  return <CollectionDetail id={useParam("id")} />;
}
