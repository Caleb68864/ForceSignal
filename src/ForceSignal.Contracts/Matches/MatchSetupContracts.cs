namespace ForceSignal.Contracts.Matches;

/// <summary>Removes a ship during fleet setup.</summary>
/// <param name="ParticipantToken">Session token of the participant making the request.</param>
public sealed record RemoveShipRequest(string ParticipantToken);

/// <summary>Removes a fleet during fleet setup.</summary>
/// <param name="ParticipantToken">Session token of the participant making the request.</param>
public sealed record RemoveFleetRequest(string ParticipantToken);

/// <summary>Updates a fleet's editable setup details.</summary>
/// <param name="ParticipantToken">Session token of the participant making the request.</param>
/// <param name="Name">Fleet name.</param>
/// <param name="Faction">Optional faction label.</param>
/// <param name="FleetColor">Optional fleet color.</param>
public sealed record UpdateFleetRequest(string ParticipantToken, string Name, string? Faction, string? FleetColor = null);

/// <summary>Starts the battle after setup is ready.</summary>
/// <param name="ParticipantToken">Session token of the participant making the request.</param>
public sealed record StartMatchRequest(string ParticipantToken);

/// <summary>Reopens setup before play has started.</summary>
/// <param name="ParticipantToken">Session token of the participant making the request.</param>
public sealed record ReopenSetupRequest(string ParticipantToken);
