import { parseCsv } from "../lib/parsers/csvParser";
import { parseJson } from "../lib/parsers/jsonParser";
import type {
  ParsedDataset,
  ParseResult,
  SupportedFormat,
} from "../lib/parsers/types";

export interface SampleDatasetDefinition {
  id: string;
  name: string;
  description: string;
  format: Extract<SupportedFormat, "csv" | "json">;
  fileName: string;
  edgeCases: string[];
  rawContent: string;
}

const EMPLOYEES_CSV = [
  "id,name,department,salary,joining date,active",
  '101,"Elena Rostova",Engineering,128000,2022-03-15,true',
  '102,"Marcus Vance",Sales,84500,07/11/2023,true',
  '103,"Priya Nair",Design,,2024-01-08,false',
  '104,"Devon Brooks",Engineering,112000,Mar 4 2021,true',
  '105,"",Marketing,76000,,true',
  '102,"Marcus Vance",Sales,84500,07/11/2023,true',
  '106,"Hana Sato","Operations, APAC",91250.5,2025/09/01,false',
].join("\n");

const PRODUCTS_JSON = JSON.stringify(
  [
    {
      id: "PRD-01",
      name: "Mechanical Keyboard TKL",
      price: 149.99,
      category: "Hardware",
      inStock: true,
      tags: ["wireless", "ergonomic", "hot-swap"],
    },
    {
      id: "PRD-02",
      name: "USB-C Dock",
      price: null,
      category: "Accessories",
      inStock: false,
      tags: ["dock"],
    },
    {
      id: "PRD-03",
      name: "",
      price: 29.5,
      category: "Accessories",
      inStock: true,
      tags: [],
    },
    {
      id: "PRD-02",
      name: "USB-C Dock",
      price: null,
      category: "Accessories",
      inStock: false,
      tags: ["dock"],
    },
    {
      id: "PRD-04",
      name: "Ultrawide Monitor Arm",
      price: 189,
      category: "Desk Setup",
      inStock: true,
      tags: ["mount", "aluminum"],
    },
  ],
  null,
  2,
);

const NESTED_ORDERS_JSON = JSON.stringify(
  [
    {
      orderId: "ORD-9001",
      orderDate: "2026-11-18T14:22:00Z",
      customer: {
        id: "CUST-12",
        name: "Aarav Mehta",
        tier: "enterprise",
      },
      items: [
        { sku: "PRD-01", qty: 2, unitPrice: 149.99 },
        { sku: "PRD-04", qty: 1, unitPrice: 189 },
      ],
      shipping: {
        method: "express",
        city: "Bengaluru",
        postalCode: "560001",
        delivered: true,
      },
    },
    {
      orderId: "ORD-9002",
      orderDate: "11/25/2026",
      customer: {
        id: "CUST-19",
        name: "Claire Dubois",
        tier: null,
      },
      items: [{ sku: "PRD-03", qty: 5, unitPrice: 29.5 }],
      shipping: {
        method: "standard",
        city: "",
        postalCode: null,
        delivered: false,
      },
    },
    {
      orderId: "ORD-9001",
      orderDate: "2026-11-18T14:22:00Z",
      customer: {
        id: "CUST-12",
        name: "Aarav Mehta",
        tier: "enterprise",
      },
      items: [
        { sku: "PRD-01", qty: 2, unitPrice: 149.99 },
        { sku: "PRD-04", qty: 1, unitPrice: 189 },
      ],
      shipping: {
        method: "express",
        city: "Bengaluru",
        postalCode: "560001",
        delivered: true,
      },
    },
  ],
  null,
  2,
);

export const SAMPLE_DATASETS: SampleDatasetDefinition[] = [
  {
    id: "employees-csv",
    name: "Employees Directory",
    description:
      "Staff roster with salaries, departments, joining dates, and active flags.",
    format: "csv",
    fileName: "employees.csv",
    edgeCases: [
      "Duplicate employee row (id 102)",
      "Empty salary and empty name strings",
      "Mixed date formats (ISO, US slash, month name, slash-delimited)",
      "Quoted comma inside department (Operations, APAC)",
      "Boolean active flags & decimal salary",
    ],
    rawContent: EMPLOYEES_CSV,
  },
  {
    id: "products-json",
    name: "Products Catalog",
    description:
      "Catalog records with pricing, stock booleans, and tag arrays.",
    format: "json",
    fileName: "products.json",
    edgeCases: [
      "Duplicate product entry (PRD-02)",
      "Null price and empty product name",
      "Nested tag arrays (empty and populated)",
      "Integer vs. float numeric prices",
    ],
    rawContent: PRODUCTS_JSON,
  },
  {
    id: "nested-orders-json",
    name: "Nested Orders",
    description:
      "Orders containing customer objects, line-item arrays, and shipping metadata.",
    format: "json",
    fileName: "orders_nested.json",
    edgeCases: [
      "Duplicate order record (ORD-9001)",
      "Deeply nested customer, items[], and shipping objects",
      "Mixed ISO timestamp and US date string",
      "Null tier/postalCode, empty city string, and delivered boolean",
    ],
    rawContent: NESTED_ORDERS_JSON,
  },
];

/**
 * Parses a sample dataset through the exact same parser pipeline used for
 * uploaded and pasted inputs.
 */
export function parseSampleDataset(
  sample: SampleDatasetDefinition,
): ParseResult<ParsedDataset> {
  if (sample.format === "json") {
    return parseJson(sample.rawContent, {
      sourceName: sample.fileName,
      nestedMode: "stringify",
    });
  }

  return parseCsv(sample.rawContent, {
    sourceName: sample.fileName,
    format: "csv",
    delimiter: ",",
  });
}
