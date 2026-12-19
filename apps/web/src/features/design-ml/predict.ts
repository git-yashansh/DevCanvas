import weights from "./weights.json";
import { validModule, type Module } from "./modules";

// Binary word indicators, dense ReLU layer, independent sigmoid outputs.
export function predict(prompt:string): Module[] {
  const words = new Set(prompt.toLowerCase().match(/[a-z0-9]+/g));
  const hidden = [...weights.b];
  weights.vocab.forEach((word,i) => {
    if (words.has(word)) weights.w[i].forEach((value,j) => { hidden[j] += value; });
  });
  const logits = [...weights.c];
  hidden.forEach((value,i) => {
    if (value > 0) weights.v[i].forEach((weight,j) => { logits[j] += weight * value; });
  });
  return weights.labels.filter((key,i):key is Module => validModule(key) && 1/(1+Math.exp(-logits[i])) >= weights.threshold);
}
