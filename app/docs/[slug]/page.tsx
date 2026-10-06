import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { Box, Container, Paper, Typography } from "@mui/material";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Link from "next/link";
import { DOCS } from "../docsConfig";

export function generateStaticParams() {
  return DOCS.map((doc) => ({ slug: doc.slug }));
}

export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = DOCS.find((entry) => entry.slug === slug);
  if (!doc) notFound();

  const filePath = path.join(process.cwd(), "app", "docs", `${slug}.md`);
  if (!fs.existsSync(filePath)) notFound();
  const markdown = fs.readFileSync(filePath, "utf-8");

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="body2" sx={{ mb: 2 }}>
        <Link href="/docs">&larr; All docs</Link>
      </Typography>
      <Paper sx={{ p: { xs: 2, md: 4 } }}>
        <Box
          sx={{
            "& h1": { fontSize: "2rem", fontWeight: 700, mt: 0 },
            "& h2": { fontSize: "1.5rem", fontWeight: 600, mt: 4 },
            "& h3": { fontSize: "1.2rem", fontWeight: 600, mt: 3 },
            "& p, & li": { lineHeight: 1.7 },
            "& code": {
              backgroundColor: "rgba(0,0,0,0.06)",
              px: 0.5,
              borderRadius: 0.5,
              fontSize: "0.9em",
            },
            "& pre": {
              backgroundColor: "rgba(0,0,0,0.06)",
              p: 2,
              borderRadius: 1,
              overflowX: "auto",
            },
            "& pre code": { backgroundColor: "transparent" },
            "& table": {
              borderCollapse: "collapse",
              width: "100%",
              my: 2,
            },
            "& th, & td": {
              border: "1px solid rgba(0,0,0,0.12)",
              px: 1.5,
              py: 0.75,
              textAlign: "left",
            },
          }}
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
        </Box>
      </Paper>
    </Container>
  );
}
