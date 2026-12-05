import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MongooseModule, type MongooseModuleOptions } from "@nestjs/mongoose";
import mongoose from "mongoose";

import { isDeployedEnvironment, type Environment } from "../config/environment";

export function buildDatabaseOptions(
  appEnvironment: Environment["APP_ENV"],
  uri: string,
): MongooseModuleOptions {
  // sanitizeFilter is deliberately not set: Mongoose 9.11 ignored it here and
  // from 9.11.4 it would silently rewrite every internal `$in`/`$ne` filter.
  // Operator injection is stopped by the whitelisting ValidationPipe.
  const commonOptions: MongooseModuleOptions = {
    uri,
    serverSelectionTimeoutMS: 5_000,
    autoIndex: !isDeployedEnvironment(appEnvironment),
  };

  // Docker Desktop advertises the Compose-only `mongodb` hostname for the
  // local single-node replica set. A direct host connection still supports
  // replica-set transactions while avoiding discovery of that hostname.
  if (appEnvironment === "development") {
    return { ...commonOptions, directConnection: true };
  }

  return commonOptions;
}

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => {
        mongoose.set("strictQuery", true);

        return buildDatabaseOptions(
          config.get("APP_ENV", { infer: true }),
          config.get("MONGODB_URI", { infer: true }),
        );
      },
    }),
  ],
})
export class DatabaseModule {}
