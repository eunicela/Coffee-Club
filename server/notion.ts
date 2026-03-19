import { Client } from "@notionhq/client";

export async function getNotionClient(): Promise<Client> {
  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) {
    throw new Error("NOTION_API_KEY is not set. Please configure a Notion Internal Integration API key.");
  }
  return new Client({ auth: apiKey });
}

function extractPageIdFromUrl(pageUrl: string): string {
  const match = pageUrl.match(/([a-f0-9]{32})(?:[?#]|$)/i);
  if (match && match[1]) {
    return match[1];
  }
  throw Error("Failed to extract page ID from URL: " + pageUrl);
}

export const NOTION_PAGE_ID = process.env.NOTION_PAGE_URL
  ? extractPageIdFromUrl(process.env.NOTION_PAGE_URL)
  : "";

export async function getNotionDatabases() {
  const notion = await getNotionClient();
  const childDatabases = [];

  try {
    let hasMore = true;
    let startCursor: string | undefined = undefined;

    while (hasMore) {
      const response = await notion.blocks.children.list({
        block_id: NOTION_PAGE_ID,
        start_cursor: startCursor,
      });

      for (const block of response.results) {
        if ((block as any).type === "child_database") {
          const databaseId = block.id;
          try {
            const databaseInfo = await notion.databases.retrieve({
              database_id: databaseId,
            });
            childDatabases.push(databaseInfo);
          } catch (error) {
            console.error(`Error retrieving database ${databaseId}:`, error);
          }
        }
      }

      hasMore = response.has_more;
      startCursor = response.next_cursor || undefined;
    }

    return childDatabases;
  } catch (error) {
    console.error("Error listing child databases:", error);
    throw error;
  }
}

export async function findDatabaseByTitle(title: string) {
  const databases = await getNotionDatabases();

  for (const db of databases) {
    if (db.title && Array.isArray(db.title) && db.title.length > 0) {
      const dbTitle = db.title[0]?.plain_text?.toLowerCase() || "";
      if (dbTitle === title.toLowerCase()) {
        return db;
      }
    }
  }

  return null;
}

export async function createDatabaseIfNotExists(title: string, properties: any) {
  const notion = await getNotionClient();
  const existingDb = await findDatabaseByTitle(title);
  if (existingDb) {
    return existingDb;
  }
  return await notion.databases.create({
    parent: {
      type: "page_id",
      page_id: NOTION_PAGE_ID
    },
    title: [
      {
        type: "text",
        text: {
          content: title
        }
      }
    ],
    properties
  });
}

export async function getTasks(tasksDatabaseId: string) {
  const notion = await getNotionClient();
  try {
    const response = await notion.databases.query({
      database_id: tasksDatabaseId,
    });

    return response.results.map((page: any) => {
      const properties = page.properties;

      const dueDate = properties.DueDate?.date?.start
        ? new Date(properties.DueDate.date.start)
        : null;

      const completedAt = properties.CompletedAt?.date?.start
        ? new Date(properties.CompletedAt.date.start)
        : null;

      return {
        notionId: page.id,
        title: properties.Title?.title?.[0]?.plain_text || "Untitled Task",
        description: properties.Description?.rich_text?.[0]?.plain_text || "",
        section: properties.Section?.select?.name || "Uncategorized",
        isCompleted: properties.Completed?.checkbox || false,
        dueDate,
        completedAt,
        priority: properties.Priority?.select?.name || null,
        status: properties.Status?.status?.name || null,
      };
    });
  } catch (error) {
    console.error("Error fetching tasks from Notion:", error);
    throw new Error("Failed to fetch tasks from Notion");
  }
}
