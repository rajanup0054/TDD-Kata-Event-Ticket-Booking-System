import express, { Express } from "express";
import { Container } from "./compositionRoot";

export function createApp(container: Container): Express {
  return express();
}