import React from "react";

import "./MoviesList.css";

export interface MoviesListProps {
  prop?: string;
}

export function MoviesList({ prop = "default value" }: MoviesListProps) {
  return <div className="MoviesList">MoviesList {prop}</div>;
}
