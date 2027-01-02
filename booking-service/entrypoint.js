import { WorkerEntrypoint } from 'cloudflare:workers';
import worker, { connectFirestore } from './worker.js';
import { acknowledgeRetention } from './retention-ack.js';

// Preserve the complete public fetch and scheduled Booking Worker unchanged.
export default worker;

// The only new capability is a named service-binding RPC method. It is not
// present on the default/public fetch handler, and needs no shared HTTP secret.
export class RequestRetentionAck extends WorkerEntrypoint {
  async acknowledge(input) {
    return acknowledgeRetention(this.env, input, connectFirestore);
  }
}
