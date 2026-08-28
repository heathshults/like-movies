import React from "react";
import Navigation from "../Navigation/Navigation";
import "./Template.css";
import Container from "@mui/material/Container";

export interface TemplateProps {
  children?: React.ReactNode;
}

export default function Template({ children }: TemplateProps) {
  return (
    <>
      <Container maxWidth="lg" sx={{ p: 0, m: 0 }}>
        <Navigation />
        {children}
      </Container>
    </>
  );
}
