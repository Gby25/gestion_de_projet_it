export interface ProjectMarginInput {
  billedAmount: number;
  actualMaterialCost: number;
  actualLaborCost: number;
  actualExtraCost: number;
  estimatedMaterialCost: number;
  estimatedLaborCost: number;
  estimatedExtraCost: number;
}

export function computeProjectMargin(input: ProjectMarginInput) {
  const estimatedTotalCost =
    input.estimatedMaterialCost + input.estimatedLaborCost + input.estimatedExtraCost;
  const actualTotalCost =
    input.actualMaterialCost + input.actualLaborCost + input.actualExtraCost;
  const estimatedMargin = input.billedAmount - estimatedTotalCost;
  const actualMargin = input.billedAmount - actualTotalCost;

  return {
    billedAmount: input.billedAmount,
    estimatedTotalCost,
    actualTotalCost,
    actualMaterialCost: input.actualMaterialCost,
    actualLaborCost: input.actualLaborCost,
    actualExtraCost: input.actualExtraCost,
    estimatedMargin,
    actualMargin,
    marginPercentage: input.billedAmount === 0 ? 0 : (actualMargin / input.billedAmount) * 100,
  };
}
