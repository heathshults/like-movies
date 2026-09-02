import React from "react";
import { Box, Container } from "@mui/material";
import Navigation from "../Navigation/Navigation";
import "./Template.css";

export interface TemplateProps {
  children?: React.ReactNode;
}

export default function Template({ children }: TemplateProps) {
  return (
    <>
      <Container maxWidth="lg" sx={{ p: 0, m: 0 }}>
        <Box sx={{ margin: "auto", display: "inline-flex", mx: "auto" }}>
          <Navigation />
        </Box>
        {children}
      </Container>
    </>
  );
}
