using System.Net;
using System.Net.Http.Json;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace ForceSignal.Api.Tests;

public sealed class SeatReclaimEndpointTests : IAsyncLifetime
{
    private readonly InMemoryMatchService _service = new();
    private readonly WebApplicationFactory<Program> _factory;
    private MatchRestoredResponse _restored = null!;
    private MatchJoinedResponse _red = null!;

    public SeatReclaimEndpointTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureTestServices(services =>
            {
                services.Remove(services.Single(d => d.ServiceType == typeof(IMatchService)));
                services.AddSingleton<IMatchService>(_service);
            });
        });
    }

    public Task InitializeAsync()
    {
        var source = new InMemoryMatchService(); var owner = source.CreateMatch(new CreateMatchRequest("Blue", "Seats", Rules: TestRules.Invented));
        var red = source.JoinMatch(new JoinMatchRequest(owner.JoinCode, "Red"));
        var fleet = source.CreateFleet(owner.MatchId, new CreateFleetRequest(owner.ParticipantToken, "Fleet", null)).Fleets.Single();
        source.CreateShip(fleet.Id, new CreateShipRequest(owner.ParticipantToken, "Ship", "Class", 1, 1, 1, 1, 1));
        _restored = _service.RestoreMatch(source.GetSnapshot(owner.MatchId), null);
        var seat = _restored.Seats.Single(s => s.DisplayName == "Red");
        _red = _service.ClaimSeat(_restored.MatchId, seat.ParticipantId, new ClaimSeatRequest("Red", _restored.JoinCode));
        _service.SetParticipantConnection(_restored.MatchId, _red.ParticipantToken, true);
        _service.SetParticipantConnection(_restored.MatchId, _red.ParticipantToken, false);
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task Test11_ClaimEndpointTakesAnOfflineSeatBack()
    {
        using var client = _factory.CreateClient();
        var seats = await client.GetFromJsonAsync<MatchSeatDto[]>($"/api/matches/{_restored.MatchId}/seats?joinCode={_restored.JoinCode}");
        Assert.False(seats!.Single(s => s.DisplayName == "Red").IsOnline);
        var response = await client.PostAsJsonAsync($"/api/matches/{_restored.MatchId}/seats/{_red.ParticipantId}/claim", new ClaimSeatRequest("Red", _restored.JoinCode));
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        var fresh = await response.Content.ReadFromJsonAsync<MatchJoinedResponse>();
        Assert.NotEqual(_red.ParticipantToken, fresh!.ParticipantToken);
        client.DefaultRequestHeaders.Add("X-Participant-Token", _red.ParticipantToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/matches/{_restored.MatchId}/snapshot")).StatusCode);
        client.DefaultRequestHeaders.Remove("X-Participant-Token"); client.DefaultRequestHeaders.Add("X-Participant-Token", fresh.ParticipantToken);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/matches/{_restored.MatchId}/snapshot")).StatusCode);
    }

    [Fact]
    public async Task Test12_ClaimEndpointRefusesAnOnlineSeatAWrongCodeAndACallerWithASeat()
    {
        using var client = _factory.CreateClient(); var redSeat = _restored.Seats.Single(s => s.DisplayName == "Red");
        _service.SetParticipantConnection(_restored.MatchId, _red.ParticipantToken, true);
        var online = await client.PostAsJsonAsync($"/api/matches/{_restored.MatchId}/seats/{redSeat.ParticipantId}/claim", new ClaimSeatRequest("Red", _restored.JoinCode));
        Assert.True(online.StatusCode == HttpStatusCode.BadRequest, await online.Content.ReadAsStringAsync()); Assert.Contains("online", await online.Content.ReadAsStringAsync());
        _service.SetParticipantConnection(_restored.MatchId, _red.ParticipantToken, false);
        var wrong = await client.PostAsJsonAsync($"/api/matches/{_restored.MatchId}/seats/{redSeat.ParticipantId}/claim", new ClaimSeatRequest("Red", "WRONG"));
        Assert.Equal(HttpStatusCode.Forbidden, wrong.StatusCode);
        var host = _restored.Seats.Single(s => s.Role == "Owner");
        client.DefaultRequestHeaders.Add("X-Participant-Token", _red.ParticipantToken);
        var caller = await client.PostAsJsonAsync($"/api/matches/{_restored.MatchId}/seats/{host.ParticipantId}/claim", new ClaimSeatRequest("Blue", _restored.JoinCode));
        Assert.Equal(HttpStatusCode.BadRequest, caller.StatusCode); Assert.Contains("already holds a seat", await caller.Content.ReadAsStringAsync());
    }
}
