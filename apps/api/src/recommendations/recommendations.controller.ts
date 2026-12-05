import { Controller, Get, Inject, Query } from "@nestjs/common";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

import { RecommendationsService as RecommendationsServiceToken } from "./recommendations.service";
import type { RecommendationsService } from "./recommendations.service";
import type { RecommendationMode } from "./recommendation.types";

class RecommendationQueryDto {
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() query?: string;
  @IsOptional() @IsString() occasion?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) budgetVnd?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(20) limit = 6;
  @IsOptional()
  @IsIn(["RELATED", "COMPLETE_LOOK", "PERSONALIZED"])
  mode: RecommendationMode = "RELATED";
}

@Controller("recommendations")
export class RecommendationsController {
  constructor(
    @Inject(RecommendationsServiceToken)
    private readonly recommendations: RecommendationsService,
  ) {}

  @Get()
  get(@Query() query: RecommendationQueryDto) {
    return this.recommendations.getRecommendations(query);
  }
}
