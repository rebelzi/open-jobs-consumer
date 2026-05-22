const amqp = require('amqplib');

const QUEUE_NAME = 'application-notifications';

let connection;
let channel;
let connectPromise;
let disabled = false;

const getAmqpUrl = () => {
  if (process.env.AMQP_URL) {
    return process.env.AMQP_URL;
  }

  const host = process.env.RABBITMQ_HOST || 'localhost';
  const port = process.env.RABBITMQ_PORT || '5672';
  const user = process.env.RABBITMQ_USER || 'guest';
  const password = process.env.RABBITMQ_PASSWORD || 'guest';

  return `amqp://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}`;
};

const getChannel = async () => {
  if (disabled) {
    return null;
  }

  if (channel) {
    return channel;
  }

  if (!connectPromise) {
    connectPromise = (async () => {
      connection = await amqp.connect(getAmqpUrl());
      connection.on('error', (error) => {
        console.error('RabbitMQ connection error:', error.message);
      });
      connection.on('close', () => {
        connection = undefined;
        channel = undefined;
      });

      channel = await connection.createChannel();
      await channel.assertQueue(QUEUE_NAME, { durable: true });

      return channel;
    })().catch((error) => {
      disabled = true;
      console.error('RabbitMQ connection failed:', error.message);
      return null;
    }).finally(() => {
      connectPromise = null;
    });
  }

  return connectPromise;
};

const consumeApplicationNotifications = async (handler) => {
  const activeChannel = await getChannel();

  if (!activeChannel) {
    throw new Error('RabbitMQ tidak tersedia');
  }

  await activeChannel.prefetch(1);

  await activeChannel.consume(QUEUE_NAME, async (message) => {
    if (!message) {
      return;
    }

    try {
      const payload = JSON.parse(message.content.toString());
      await handler(payload);
      activeChannel.ack(message);
    } catch (error) {
      console.error('Failed to process RabbitMQ message:', error.message);
      activeChannel.nack(message, false, false);
    }
  });
};

module.exports = {
  QUEUE_NAME,
  consumeApplicationNotifications,
};