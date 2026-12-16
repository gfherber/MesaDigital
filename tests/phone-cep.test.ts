import { describe, expect, it } from "vitest";
import { composeAddress, maskCep, matchZone, parseViaCep } from "@/lib/cep";
import { formatStoredPhone, maskPhone } from "@/lib/phone";
import { normalizeWhatsapp } from "@/lib/order/whatsapp";

describe("maskPhone", () => {
  it.each([
    ["", ""],
    ["5", "(5"],
    ["51", "(51"],
    ["519", "(51) 9"],
    ["519999", "(51) 9999"],
    ["5199999", "(51) 9999-9"],
    ["5133334444", "(51) 3333-4444"],
    ["51999999999", "(51) 99999-9999"],
    ["519999999999999", "(51) 99999-9999"],
    ["+55 51 99999-9999", "(51) 99999-9999"],
    ["(51) 99999-9999", "(51) 99999-9999"],
  ])("%s -> %s", (input, out) => expect(maskPhone(input)).toBe(out));

  it("o valor mascarado continua sendo aceito pelo servidor", () => {
    expect(normalizeWhatsapp(maskPhone("51999999999"))).toBe("5551999999999");
  });

  it("mostra o número salvo no banco", () => {
    expect(formatStoredPhone("5551999999999")).toBe("(51) 99999-9999");
    expect(formatStoredPhone("555133334444")).toBe("(51) 3333-4444");
    expect(formatStoredPhone(null)).toBe("");
  });
});

describe("CEP", () => {
  it("máscara", () => {
    expect(maskCep("90010000")).toBe("90010-000");
    expect(maskCep("9001")).toBe("9001");
    expect(maskCep("90010-000123")).toBe("90010-000");
  });

  it("lê a resposta do ViaCEP", () => {
    expect(
      parseViaCep({ cep: "90010-000", logradouro: "Rua Siqueira Campos", bairro: "Centro Histórico", localidade: "Porto Alegre", uf: "RS" }),
    ).toEqual({ cep: "90010-000", street: "Rua Siqueira Campos", neighborhood: "Centro Histórico", city: "Porto Alegre", uf: "RS" });
  });

  it("CEP inexistente (erro como texto ou booleano)", () => {
    expect(parseViaCep({ erro: "true" })).toBeNull();
    expect(parseViaCep({ erro: true })).toBeNull();
    expect(parseViaCep(null)).toBeNull();
  });

  it("monta o endereço", () => {
    expect(
      composeAddress({ street: "Rua A", number: "12", complement: "ap 3", neighborhood: "Centro", city: "Porto Alegre", uf: "RS" }),
    ).toBe("Rua A, 12, ap 3 - Centro, Porto Alegre/RS");
    expect(composeAddress({ street: "Rua A", number: "12" })).toBe("Rua A, 12");
  });

  it("casa o bairro do CEP com a zona de entrega", () => {
    const zones = [{ neighborhood: "Jardim América" }, { neighborhood: "Centro Histórico" }];
    expect(matchZone(zones, "jardim america")).toBe(zones[0]);
    expect(matchZone(zones, "Centro  Historico")).toBe(zones[1]);
    expect(matchZone(zones, "Bela Vista")).toBeNull();
    expect(matchZone(zones, "")).toBeNull();
  });
});
