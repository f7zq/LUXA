using System.ComponentModel.DataAnnotations;

namespace MovieApi.Entities
{
    public class Advertisement
    {
        [Key]
        public int Id { get; set; }
        public bool Enabled { get; set; }
        public string? Url { get; set; }
    }
}
