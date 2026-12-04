// The room and its table share a right-handed coordinate system in metres.
// The camera looks over the near edge toward Lucy's plinth at z = -1.6.
window.SupperCamera = class SupperCamera {
  constructor() {
    this.target = [0, .65, -.25];
    this.seat = { yaw: 0, pitch: .54, radius: 2.68 };
    this.position = { ...this.seat };
    this.goal = { ...this.seat };
  }

  returnToTable() {
    // Choose the short way back after a full trip around the room.
    this.position.yaw = Math.atan2(Math.sin(this.position.yaw), Math.cos(this.position.yaw));
    this.goal = { ...this.seat };
  }

  orbit(horizontal, vertical) {
    this.goal.yaw += horizontal;
    this.goal.pitch = Math.max(.08, Math.min(1.13, this.goal.pitch + vertical));
  }

  zoom(amount) {
    this.goal.radius = Math.max(1.15, Math.min(3.2, this.goal.radius * Math.exp(amount)));
  }

  frame(dt, aspect) {
    const blend = 1 - Math.exp(-12 * dt);
    for (const key of Object.keys(this.seat)) {
      this.position[key] += (this.goal[key] - this.position[key]) * blend;
    }
    const {yaw, pitch, radius} = this.position;
    const horizontal = radius * Math.cos(pitch);
    const [x,y,z] = this.target;
    const eye = [x + Math.sin(yaw)*horizontal, y + Math.sin(pitch)*radius, z + Math.cos(yaw)*horizontal];
    const fieldOfView = 2 * Math.atan(Math.max(.34, .77 / aspect));
    return { eye, target: this.target, fieldOfView };
  }
};
