import React from "react";
import { Box, Container, Grid, Typography } from "@mui/material";
import "./Home.css";

export interface HomeProps {
  prop?: string;
}

export function Home({ prop = "default value" }: HomeProps) {
  return (
    <Container className="">
      <Grid container spacing={2}>
        <Grid size={12}>
          <Box>
            <Typography variant="h4">Home {prop}</Typography>
          </Box>
        </Grid>
      </Grid>
    </Container>
  );
}
