import { Body, Controller, Inject, Post, UseGuards } from "@nestjs/common";

import { AiToolAuthGuard } from "./ai-tool-auth.guard";
import { AiKnowledgeToolsService } from "./ai-knowledge-tools.service";
import { AiToolsService } from "./ai-tools.service";
// DTO classes are required as runtime decorator metadata by Nest.
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import {
  ProductAvailabilityToolDto,
  ProductDetailsToolDto,
  SearchProductsToolDto,
  SearchKnowledgeToolDto,
  RelatedProductsToolDto,
  CompleteLookToolDto,
} from "./dto/ai-tool.dto";

@Controller("internal/ai/tools")
@UseGuards(AiToolAuthGuard)
export class AiToolsController {
  constructor(
    @Inject(AiToolsService) private readonly tools: AiToolsService,
    @Inject(AiKnowledgeToolsService)
    private readonly knowledge: AiKnowledgeToolsService,
  ) {}

  @Post("search-products")
  search(@Body() input: SearchProductsToolDto) {
    return this.tools.search(input);
  }

  @Post("product-details")
  details(@Body() input: ProductDetailsToolDto) {
    return this.tools.details(input.slug);
  }

  @Post("availability")
  availability(@Body() input: ProductAvailabilityToolDto) {
    return this.tools.availability(input);
  }

  @Post("related-products")
  related(@Body() input: RelatedProductsToolDto) {
    return this.tools.related(input);
  }

  @Post("complete-look")
  completeLook(@Body() input: CompleteLookToolDto) {
    return this.tools.completeLook(input);
  }

  @Post("search-knowledge")
  searchKnowledge(@Body() input: SearchKnowledgeToolDto) {
    return this.knowledge.search(input);
  }
}
