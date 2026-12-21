import * as core from "@actions/core";
import { installAndGetFolder } from "./install";
import { validateSubscription } from "./subscription";

async function run(): Promise<void> {
  await validateSubscription();
  const binaryFolder = await installAndGetFolder();
  core.addPath(binaryFolder);

  core.info("Added spacectl to PATH: " + binaryFolder);
}

run();
