"use client";

import {
  Container,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { DOCS } from "./docsConfig";
import "./docs.css";

export default function DocsIndexPage() {
  return (
    <Container id="docs-container" maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ mb: 3 }}>
        Documentation
      </Typography>
      <Paper classes={{ root: "docs-paper" }}>
        <List>
          {DOCS.map((doc) => (
            <ListItemButton
              key={doc.slug}
              component={Link}
              href={`/docs/${doc.slug}`}
            >
              <ListItemText primary={doc.title} />
            </ListItemButton>
          ))}
        </List>
      </Paper>
    </Container>
  );
}
