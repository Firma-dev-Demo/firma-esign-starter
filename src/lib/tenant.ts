import "server-only";
import { db, type Contract, type Customer } from "@/lib/db";
import { firma, firmaFor } from "@/lib/firma";

export async function getCustomer(id: string) {
  const { data } = await db.from("customers").select("*").eq("id", id).maybeSingle<Customer>();
  return data;
}

// The Firma.dev client for a contract: the customer's workspace (Part 5),
// or the demo workspace for contracts sent before customers existed (Parts 1 to 4).
export async function clientForContract(contract: Contract) {
  if (!contract.customer_id) return firma;
  const customer = await getCustomer(contract.customer_id);
  if (!customer) throw new Error("Customer not found for contract");
  return firmaFor(customer.firma_api_key);
}

export async function clientForCustomer(customerId: string | null | undefined) {
  if (!customerId) return firma;
  const customer = await getCustomer(customerId);
  if (!customer) throw new Error("Customer not found");
  return firmaFor(customer.firma_api_key);
}
