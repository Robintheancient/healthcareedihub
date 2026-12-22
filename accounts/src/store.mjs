// Member and session records in DynamoDB. To use another database, replace this file only.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

export function createStore({ membersTable, sessionsTable, client = DynamoDBDocumentClient.from(new DynamoDBClient({})) }) {
  const get = async (TableName, Key) => (await client.send(new GetCommand({ TableName, Key, ConsistentRead: true }))).Item;
  return {
    getMember: (memberId) => get(membersTable, { memberId }),
    getSession: (sessionId) => get(sessionsTable, { sessionId }),
    putSession: (session) => client.send(new PutCommand({ TableName: sessionsTable, Item: session })),
    deleteSession: (sessionId) => client.send(new DeleteCommand({ TableName: sessionsTable, Key: { sessionId } })),
    deleteMember: (memberId) => client.send(new DeleteCommand({ TableName: membersTable, Key: { memberId } })),

    // First sign-in creates the member; later ones refresh name, email and last sign-in.
    async saveSignIn({ memberId, email, name, at, signUpPage, termsVersion }) {
      const { Attributes } = await client.send(new UpdateCommand({
        TableName: membersTable,
        Key: { memberId },
        UpdateExpression: 'SET email = :email, #name = :name, lastSignInAt = :at, createdAt = if_not_exists(createdAt, :at), '
          + 'signUpPage = if_not_exists(signUpPage, :page), termsVersion = :terms ADD signInCount :one',
        ExpressionAttributeNames: { '#name': 'name' },
        ExpressionAttributeValues: { ':email': email, ':name': name, ':at': at, ':page': signUpPage, ':terms': termsVersion, ':one': 1 },
        ReturnValues: 'ALL_NEW',
      }));
      return Attributes;
    },
  };
}
