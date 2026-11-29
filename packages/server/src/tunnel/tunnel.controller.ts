import { Controller, Post, Get, Delete, Param, Body, Res, Inject } from "@nestjs/common";
import type { Response } from "express";
import type { ApiResponse, RemotePort, TunnelInfo, TunnelInput } from "@termloop/shared";
import { TunnelService } from "./tunnel.service.js";

const message = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

@Controller("tunnel")
export class TunnelController {
  constructor(@Inject(TunnelService) private readonly tunnels: TunnelService) {}

  /** Every active tunnel across all connections. */
  @Get()
  listAll(): ApiResponse<TunnelInfo[]> {
    return { success: true, data: this.tunnels.list() };
  }

  /** Stops one tunnel by id. */
  @Delete("by-id/:id")
  destroyById(@Param("id") id: string, @Res({ passthrough: true }) res: Response): ApiResponse {
    if (!this.tunnels.destroy(id)) {
      res.status(404);
      return { success: false, error: "Tunnel not found" };
    }
    return { success: true };
  }

  @Post(":connectionId")
  async create(
    @Param("connectionId") connectionId: string,
    @Body() body: TunnelInput,
    @Res({ passthrough: true }) res: Response
  ): Promise<ApiResponse<TunnelInfo>> {
    const remotePort = Number(body?.remotePort);
    if (!body?.remoteHost || !Number.isInteger(remotePort) || remotePort < 1 || remotePort > 65535) {
      res.status(400);
      return { success: false, error: "remoteHost and a valid remotePort are required" };
    }
    try {
      const data = await this.tunnels.create(connectionId, body.remoteHost, remotePort, {
        localPort: body.localPort ? Number(body.localPort) : undefined,
        bindHost: body.bindHost,
      });
      return { success: true, data };
    } catch (err: unknown) {
      res.status(500);
      return { success: false, error: message(err, "Failed to create tunnel") };
    }
  }

  @Get(":connectionId/remote-ports")
  async remotePorts(
    @Param("connectionId") connectionId: string,
    @Res({ passthrough: true }) res: Response
  ): Promise<ApiResponse<RemotePort[]>> {
    try {
      return { success: true, data: await this.tunnels.remotePorts(connectionId) };
    } catch (err: unknown) {
      res.status(500);
      return { success: false, error: message(err, "Failed to list remote ports") };
    }
  }

  @Get(":connectionId")
  list(@Param("connectionId") connectionId: string): ApiResponse<TunnelInfo[]> {
    return { success: true, data: this.tunnels.list(connectionId) };
  }

  /** Legacy: stop the tunnel to body's remoteHost:remotePort on this connection. */
  @Delete(":connectionId")
  destroy(@Param("connectionId") connectionId: string, @Body() body: TunnelInput): ApiResponse {
    this.tunnels.destroyByTarget(connectionId, body.remoteHost, Number(body.remotePort));
    return { success: true };
  }
}
