import React from "react";
import Template from "./Template";

interface TemplatePageProps {
  children: React.ReactNode;
}

export default function TemplatePage({ children }: TemplatePageProps) {
  return <Template>{children}</Template>;
}
