import { Controller, Get, Inject, Query } from "@nestjs/common";
import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

import { RecommendationsService } from "./recommendations.service";
import type { RecommendationMode } from "./recommendation.types";

class RecommendationQueryDto {
  @IsOptional()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(120)
  productSlug?: string;
  @IsOptional() @IsString() @MaxLength(120) category?: string;
  @IsOptional() @IsString() @MaxLength(100) query?: string;
  @IsOptional() @IsString() @MaxLength(80) occasion?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) budgetVnd?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(20) limit = 6;
  @IsOptional()
  @IsIn(["RELATED", "COMPLETE_LOOK", "PERSONALIZED"])
  mode: RecommendationMode = "RELATED";
}

@Controller("recommendations")
export class RecommendationsController {
  constructor(
    @Inject(RecommendationsService)
    private readonly recommendations: RecommendationsService,
  ) {}

  @Get()
  get(@Query() { productSlug, ...query }: RecommendationQueryDto) {
    return this.recommendations.getRecommendations({
      ...query,
      ...(productSlug ? { anchorSlug: productSlug } : {}),
    });
  }
}
